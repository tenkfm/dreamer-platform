import { Injectable, Logger } from '@nestjs/common';
import type { AiDailyLimit, RateLimitDetails } from '@dreamer/shared';
import { AnalyticsService } from '../../analytics/analytics.service';
import { AppException } from '../../common/errors/app-exception';
import { localDay } from '../../common/local-day';
import { RateLimitService } from '../../common/rate-limit/rate-limit.service';
import { AppConfigService } from '../../config/app-config.service';
import { PrismaService } from '../../prisma/prisma.service';

const MESSAGES: Record<AiDailyLimit, string> = {
  interpretations_per_day: 'You have reached today’s limit of interpretations',
  image_regen_per_day: 'You have reached today’s limit of new images',
  tts_alt_per_day: 'You have reached today’s limit of voice-overs',
};

/**
 * Anti-abuse ceilings on AI work per user and calendar day (the user's zone).
 * They are not the paywall - a paying user hits them only by scripting the
 * app - but they cap what one account can cost (PRD, margin risk). Values come
 * from AI_LIMIT_*; counters live in Redis and expire at the local midnight.
 */
@Injectable()
export class AiLimitsService {
  private readonly logger = new Logger(AiLimitsService.name);

  constructor(
    private readonly rateLimit: RateLimitService,
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly analytics: AnalyticsService,
  ) {}

  max(limit: AiDailyLimit): number {
    switch (limit) {
      case 'interpretations_per_day':
        return this.config.get('AI_LIMIT_INTERPRETATIONS_PER_DAY');
      case 'image_regen_per_day':
        return this.config.get('AI_LIMIT_IMAGE_REGEN_PER_DAY');
      case 'tts_alt_per_day':
        return this.config.get('AI_LIMIT_TTS_ALT_PER_DAY');
    }
  }

  private async window(userId: string, limit: AiDailyLimit, now: Date) {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      select: { timezone: true },
    });
    const { day, resetAt } = localDay(now, profile?.timezone ?? 'UTC');
    const ttlSec = Math.max(1, Math.ceil((resetAt.getTime() - now.getTime()) / 1000));
    return { key: `ai:${limit}:${userId}:${day}`, resetAt, ttlSec };
  }

  /**
   * Counts one unit and throws RATE_LIMITED with the reset time once over the
   * limit. Call it before the AI work, where the request is certain to cost.
   */
  async consume(userId: string, limit: AiDailyLimit, now = new Date()): Promise<void> {
    const max = this.max(limit);
    const { key, resetAt, ttlSec } = await this.window(userId, limit, now);
    const result = await this.rateLimit.hit(key, max, ttlSec);
    if (result.allowed) return;

    this.logger.warn(`AI limit ${limit} (${max}/day) reached by user ${userId}`);
    this.analytics.capture(userId, 'limit_reached', { limit });
    const details: RateLimitDetails = {
      retryAfterSec: result.retryAfterSec,
      limit,
      max,
      resetAt: resetAt.toISOString(),
    };
    throw new AppException('RATE_LIMITED', MESSAGES[limit], { ...details });
  }

  /** Gives a unit back when the work it paid for did not happen after all. */
  async refund(userId: string, limit: AiDailyLimit, now = new Date()): Promise<void> {
    const { key } = await this.window(userId, limit, now);
    await this.rateLimit.decrement(key);
  }

  async used(userId: string, limit: AiDailyLimit, now = new Date()): Promise<number> {
    const { key } = await this.window(userId, limit, now);
    return this.rateLimit.count(key);
  }
}
