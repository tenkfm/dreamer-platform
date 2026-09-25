import { Injectable } from '@nestjs/common';
import {
  addDays,
  dateKeyIn,
  monthInsight,
  morningInsight,
  mondayOf,
  startOfDayIn,
  weekInsight,
  type InsightDream,
  type MonthInsight,
  type MorningInsight,
  type WeekInsight,
} from '@dreamer/shared';
import { AppException } from '../common/errors/app-exception';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { ProfileService } from '../users/profile.service';

/** A safety net only: every change of the journal drops the cache at once. */
const CACHE_TTL_SEC = 3600;

/**
 * Home and Journal insights (rules in @dreamer/shared), in the user's time
 * zone, cached in Redis. The cache key carries a per-user version - bumped on
 * every new, interpreted or deleted dream - and the user's current day and
 * zone, so a stale answer is never served and nothing needs deleting.
 */
@Injectable()
export class InsightsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly profiles: ProfileService,
  ) {}

  /** The journal changed: every cached insight of the user is out of date. */
  async invalidate(userId: string): Promise<void> {
    await this.redis.client.incr(`insights:ver:${userId}`);
  }

  private async cached<T>(
    userId: string,
    name: string,
    compute: (tz: string, now: Date) => Promise<T>,
  ): Promise<T> {
    const [version, timeZone] = await Promise.all([
      this.redis.client.get(`insights:ver:${userId}`),
      this.profiles.timeZone(userId),
    ]);
    const now = new Date();
    const key = `insights:${userId}:v${version ?? 0}:${timeZone}:${dateKeyIn(now, timeZone)}:${name}`;
    const hit = await this.redis.client.get(key);
    if (hit !== null) return JSON.parse(hit) as T;
    const value = await compute(timeZone, now);
    await this.redis.client.set(key, JSON.stringify(value), 'EX', CACHE_TTL_SEC);
    return value;
  }

  private async dreams(userId: string, from: Date, to: Date): Promise<InsightDream[]> {
    const rows = await this.prisma.dream.findMany({
      where: { userId, createdAt: { gte: from, lt: to } },
      select: { createdAt: true, emotions: true, symbols: { select: { keyword: true } } },
    });
    return rows.map((r) => ({
      createdAt: r.createdAt,
      emotions: r.emotions,
      symbols: r.symbols.map((s) => s.keyword),
    }));
  }

  private async thisWeek(userId: string, timeZone: string, now: Date) {
    const monday = mondayOf(dateKeyIn(now, timeZone));
    return this.dreams(
      userId,
      startOfDayIn(monday, timeZone),
      startOfDayIn(addDays(monday, 7), timeZone),
    );
  }

  week(userId: string): Promise<WeekInsight> {
    return this.cached(userId, 'week', async (tz, now) =>
      weekInsight(await this.thisWeek(userId, tz, now), now, tz),
    );
  }

  morning(userId: string): Promise<MorningInsight> {
    return this.cached(userId, 'morning', async (tz, now) =>
      morningInsight(await this.thisWeek(userId, tz, now), now, tz),
    );
  }

  /** `month` "2026-09", default the current one; a month that has not begun is refused. */
  month(userId: string, month?: string): Promise<MonthInsight> {
    return this.cached(userId, `month:${month ?? 'current'}`, async (tz, now) => {
      const current = dateKeyIn(now, tz).slice(0, 7);
      const target = month ?? current;
      if (target > current)
        throw new AppException('VALIDATION_FAILED', 'That month has not begun', {
          issues: [{ path: 'month', message: 'Must not be in the future' }],
        });
      const first = `${target}-01`;
      const next = addDays(first, 31).slice(0, 7) + '-01';
      const dreams = await this.dreams(userId, startOfDayIn(first, tz), startOfDayIn(next, tz));
      return monthInsight(dreams, target, now, tz);
    });
  }
}
