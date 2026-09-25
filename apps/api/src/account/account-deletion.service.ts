import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AnalyticsService } from '../analytics/analytics.service';
import { AppleAuthClient } from '../auth/apple/apple-auth.client';
import { EncryptionService } from '../crypto/encryption.service';
import { sha256 } from '../crypto/tokens';
import { PostHogAdminClient } from '../integrations/posthog-admin.client';
import { RevenueCatClient } from '../integrations/revenuecat.client';
import { userExistsKey } from '../common/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { QUEUE, jobId } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import { OBJECT_STORAGE, storageKeys, type ObjectStorage } from '../storage/object-storage';

export const ACCOUNT_DELETION_JOB = 'account-deletion';

export interface AccountDeletionJob {
  deletionId: string;
  userId: string;
  /** Apple refresh tokens, still encrypted - only the worker decrypts them, to revoke. */
  appleTokensEnc: string[];
}

type StepResult = 'done' | 'skipped';

/**
 * Deleting an account (App Review 5.1.1(v), GDPR): every row in one cascading
 * delete, then a cleanup job for what lives elsewhere - files in R2, the Apple
 * grant, the RevenueCat subscriber, the PostHog person. The job is retried
 * until every step is done; each step is idempotent. The journal keeps only a
 * hash of the id and the outcome of each step.
 *
 * The App Store subscription itself cannot be cancelled by us - the app tells
 * the user to cancel it in iOS settings before deleting.
 */
@Injectable()
export class AccountDeletionService {
  private readonly logger = new Logger(AccountDeletionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
    private readonly analytics: AnalyticsService,
    private readonly apple: AppleAuthClient,
    private readonly revenuecat: RevenueCatClient,
    private readonly posthog: PostHogAdminClient,
    private readonly encryption: EncryptionService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
    private readonly redis: RedisService,
  ) {}

  async deleteAccount(userId: string): Promise<void> {
    // Sent while the person still exists; the PostHog step erases it afterwards.
    this.analytics.capture(userId, 'account_deleted', {});

    const identities = await this.prisma.authIdentity.findMany({
      where: { userId, provider: 'apple', appleRefreshTokenEnc: { not: null } },
      select: { appleRefreshTokenEnc: true },
    });
    const [deletion] = await this.prisma.$transaction([
      this.prisma.accountDeletion.create({ data: { userIdHash: sha256(userId) } }),
      this.prisma.user.delete({ where: { id: userId } }),
    ]);
    // Access tokens of the account stop now, not when the auth cache expires.
    await this.redis.client.del(userExistsKey(userId));
    await this.queue.add<AccountDeletionJob>(
      QUEUE.CLEANUP,
      ACCOUNT_DELETION_JOB,
      {
        deletionId: deletion.id,
        userId,
        appleTokensEnc: identities.map((i) => i.appleRefreshTokenEnc!).filter(Boolean),
      },
      // Retried for a day: a provider being down must not leave data behind.
      {
        jobId: jobId('account-deletion', deletion.id),
        attempts: 10,
        backoff: { type: 'exponential', delay: 60_000 },
      },
    );
  }

  /** The cleanup job. Steps already done on a previous attempt are not repeated. */
  async runCleanup(job: AccountDeletionJob): Promise<Record<string, string>> {
    const row = await this.prisma.accountDeletion.findUniqueOrThrow({
      where: { id: job.deletionId },
    });
    const steps: Record<string, string> = { ...(row.steps as Record<string, string>) };
    const failures: string[] = [];

    const run = async (name: string, step: () => Promise<StepResult>) => {
      if (steps[name] === 'done' || steps[name] === 'skipped') return;
      try {
        steps[name] = await step();
      } catch (error) {
        steps[name] = `failed: ${(error as Error).message.slice(0, 200)}`;
        failures.push(name);
      }
    };

    await run('storage', async () => {
      await this.storage.deletePrefix(storageKeys.userPrefix(job.userId));
      await this.storage.deletePrefix(storageKeys.recordingPrefix(job.userId));
      return 'done';
    });
    await run('apple', async () => {
      if (job.appleTokensEnc.length === 0 || !this.apple.configured) return 'skipped';
      for (const sealed of job.appleTokensEnc)
        await this.apple.revoke(this.encryption.decrypt(sealed));
      return 'done';
    });
    await run('revenuecat', () => this.revenuecat.deleteSubscriber(job.userId));
    await run('posthog', () => this.posthog.deletePerson(job.userId));

    await this.prisma.accountDeletion.update({
      where: { id: job.deletionId },
      data: {
        steps: steps as Prisma.InputJsonValue,
        completedAt: failures.length ? null : new Date(),
      },
    });
    if (failures.length)
      throw new Error(`Account deletion cleanup incomplete: ${failures.join(', ')}`);
    this.logger.log(`Account deletion ${job.deletionId} completed`);
    return steps;
  }
}
