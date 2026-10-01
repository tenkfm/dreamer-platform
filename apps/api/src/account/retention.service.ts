import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export const RETENTION_JOB = 'retention';

const DAY = 86_400_000;

/**
 * How long operational records are kept (docs/security.md). User content -
 * dreams, notes, images, voice-overs - is kept until the user deletes it or
 * the account; these are the records around it.
 */
export const RETENTION_DAYS = {
  /** Sign-in links: single use, 15 minutes valid - a day covers any debugging. */
  magicLinkTokens: 1,
  /** Refresh tokens past expiry or revoked. */
  refreshTokens: 30,
  /** kie.ai task rows once finished (the result files are in R2). */
  kieTasks: 30,
  /** RevenueCat webhook journal: a year of subscription history, plus a month. */
  revenueCatEvents: 400,
  /** AI usage rows: two years of cost history for the unit economics. */
  aiUsage: 730,
  /** Who opened which dream in the admin. */
  adminAuditLog: 730,
  /** Free web interpretations (dream text included) and their share links. */
  webInterpretations: 90,
} as const;

/** The daily sweep of the cleanup queue. */
@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);

  constructor(private readonly prisma: PrismaService) {}

  async sweep(now = new Date()): Promise<Record<keyof typeof RETENTION_DAYS, number>> {
    const before = (days: number) => new Date(now.getTime() - days * DAY);
    const d = RETENTION_DAYS;
    const [magic, refresh, kie, rc, usage, audit, web] = await Promise.all([
      this.prisma.magicLinkToken.deleteMany({
        where: { createdAt: { lt: before(d.magicLinkTokens) } },
      }),
      this.prisma.refreshToken.deleteMany({
        where: {
          OR: [
            { expiresAt: { lt: before(d.refreshTokens) } },
            { revokedAt: { lt: before(d.refreshTokens) } },
          ],
        },
      }),
      this.prisma.kieTask.deleteMany({ where: { finishedAt: { lt: before(d.kieTasks) } } }),
      this.prisma.revenueCatEvent.deleteMany({
        where: { eventAt: { lt: before(d.revenueCatEvents) } },
      }),
      this.prisma.aiUsage.deleteMany({ where: { createdAt: { lt: before(d.aiUsage) } } }),
      this.prisma.adminAuditLog.deleteMany({
        where: { createdAt: { lt: before(d.adminAuditLog) } },
      }),
      this.prisma.webInterpretation.deleteMany({
        where: { createdAt: { lt: before(d.webInterpretations) } },
      }),
    ]);
    const removed = {
      magicLinkTokens: magic.count,
      refreshTokens: refresh.count,
      kieTasks: kie.count,
      revenueCatEvents: rc.count,
      aiUsage: usage.count,
      adminAuditLog: audit.count,
      webInterpretations: web.count,
    };
    this.logger.log(`Retention sweep: ${JSON.stringify(removed)}`);
    return removed;
  }
}
