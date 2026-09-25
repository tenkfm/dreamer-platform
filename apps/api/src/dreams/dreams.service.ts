import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  textLengthBucket,
  type CreateDream,
  type DreamDetail,
  type DreamStatusResponse,
} from '@dreamer/shared';
import { AiLimitsService } from '../ai/limits/ai-limits.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { AppException, notFound } from '../common/errors/app-exception';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import { OBJECT_STORAGE, type ObjectStorage } from '../storage/object-storage';
import { PaywallService } from '../subscriptions/paywall.service';
import { ProfileService } from '../users/profile.service';
import { DREAM_RELATIONS, toDreamDetail } from './dream.mapper';

export const INTERPRET_JOB = 'interpret';
export interface InterpretJob {
  dreamId: string;
}
/** One job per run: a retry is a new run, so it gets a new id. */
export const interpretJobId = (dreamId: string, run: number) => `interpret:${dreamId}:${run}`;

@Injectable()
export class DreamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
    private readonly profiles: ProfileService,
    private readonly analytics: AnalyticsService,
    private readonly limits: AiLimitsService,
    private readonly paywall: PaywallService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  /**
   * Creates the dream and queues its interpretation. Idempotent by clientId:
   * the app retries a POST that timed out, and the retry must return the
   * dream already created - not a second one, and not a second LLM bill.
   */
  async create(
    userId: string,
    input: CreateDream,
  ): Promise<{ dream: DreamDetail; created: boolean }> {
    const existing = await this.prisma.dream.findUnique({
      where: { userId_clientId: { userId, clientId: input.clientId } },
    });
    if (existing) return { dream: await this.detail(userId, existing.id), created: false };

    // Only a new dream is paid for: a replayed POST costs nothing and must not use up anything.
    const access = await this.paywall.authorizeInterpretation(userId);
    try {
      await this.limits.consume(userId, 'interpretations_per_day');
    } catch (error) {
      await this.paywall.refund(userId, access);
      throw error;
    }
    let dreamId: string;
    try {
      const dream = await this.prisma.dream.create({
        data: {
          userId,
          clientId: input.clientId,
          text: input.text,
          emotions: input.details?.emotions ?? [],
          recurrence: input.details?.recurrence ?? null,
          someoneSpecific: input.details?.someoneSpecific ?? null,
          recordedAt: input.recordedAt ? new Date(input.recordedAt) : null,
        },
      });
      dreamId = dream.id;
    } catch (error) {
      // Two identical POSTs in flight: the other one created it.
      await this.limits.refund(userId, 'interpretations_per_day');
      await this.paywall.refund(userId, access);
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return this.create(userId, input);
      }
      throw error;
    }
    await this.queue.add<InterpretJob>(
      QUEUE.INTERPRET,
      INTERPRET_JOB,
      { dreamId },
      { jobId: interpretJobId(dreamId, 1) },
    );
    this.analytics.capture(userId, 'dream_created', {
      hasDetails: !!input.details,
      emotions: input.details?.emotions ?? [],
      textLength: textLengthBucket(input.text.length),
      viaStt: !!input.recordingId,
      free: access.free,
      paywallVariant: access.paywallVariant,
    });
    return { dream: await this.detail(userId, dreamId), created: true };
  }

  async detail(userId: string, dreamId: string): Promise<DreamDetail> {
    const dream = await this.prisma.dream.findFirst({
      where: { id: dreamId, userId },
      include: DREAM_RELATIONS,
    });
    if (!dream) throw notFound('Dream');
    return toDreamDetail(dream, await this.profiles.preferredLens(userId), (key) =>
      this.storage.url(key),
    );
  }

  async status(userId: string, dreamId: string): Promise<DreamStatusResponse> {
    const dream = await this.prisma.dream.findFirst({
      where: { id: dreamId, userId },
      select: { id: true, status: true, analysisStep: true, title: true, errorCode: true },
    });
    if (!dream) throw notFound('Dream');
    return {
      id: dream.id,
      status: dream.status,
      analysisStep: dream.analysisStep,
      title: dream.title,
      errorCode: dream.errorCode as DreamStatusResponse['errorCode'],
    };
  }

  /** Runs a failed interpretation again. Only a failed dream can be retried. */
  async retry(userId: string, dreamId: string): Promise<DreamStatusResponse> {
    const reset = await this.prisma.dream.updateMany({
      where: { id: dreamId, userId, status: 'failed' },
      data: { status: 'analyzing', analysisStep: 0, errorCode: null },
    });
    if (reset.count === 0) {
      const exists = await this.prisma.dream.count({ where: { id: dreamId, userId } });
      if (!exists) throw notFound('Dream');
      throw new AppException('CONFLICT', 'Only a failed interpretation can be retried');
    }
    await this.queue.add<InterpretJob>(
      QUEUE.INTERPRET,
      INTERPRET_JOB,
      { dreamId },
      { jobId: interpretJobId(dreamId, Date.now()) },
    );
    return this.status(userId, dreamId);
  }
}
