import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  addDays,
  DreamCodesSchema,
  dateKeyIn,
  dreamProfile,
  homeCards,
  monthInsight,
  morningInsight,
  mondayOf,
  startOfDayIn,
  weekInsight,
  type DreamCodes,
  type DreamProfile,
  type HomeCard,
  type HomeCardPlan,
  type HomeCards,
  type InsightDream,
  type MonthInsight,
  type MorningInsight,
  type WeekInsight,
} from '@dreamer/shared';
import { AppException } from '../common/errors/app-exception';
import { AppConfigService } from '../config/app-config.service';
import { StoredContentSchema } from '../dreams/dream.mapper';
import { IMAGE_WIDTHS } from '../images/image-style';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { OBJECT_STORAGE, storageKeys, type ObjectStorage } from '../storage/object-storage';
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
    private readonly config: AppConfigService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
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

  /**
   * The dream profile (BE-17.7): every coded dream of the person against the
   * Hall/Van de Castle norms. Not cached - one indexed query over a few hundred rows.
   */
  async dreamProfile(userId: string): Promise<DreamProfile> {
    const rows = await this.prisma.dream.findMany({
      where: { userId, status: 'ready', codes: { not: Prisma.DbNull } },
      select: { codes: true },
    });
    const codes = rows.flatMap((r) => {
      const parsed = DreamCodesSchema.safeParse(r.codes);
      return parsed.success ? [parsed.data as DreamCodes] : [];
    });
    return dreamProfile(codes);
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

  /**
   * Home's cards (rules in @dreamer/shared home-card-rules). Not cached: a
   * handful of small queries, and the answer turns with the hour, not only
   * with the journal. Image links are signed per request.
   */
  async cards(userId: string): Promise<HomeCards> {
    const timeZone = await this.profiles.timeZone(userId);
    const now = new Date();
    const today = dateKeyIn(now, timeZone);
    const [week, last, library] = await Promise.all([
      this.thisWeek(userId, timeZone, now),
      this.prisma.dream.findFirst({
        where: {
          userId,
          status: 'ready',
          createdAt: { lt: startOfDayIn(today, timeZone) },
          // A crisis dream is never brought back up on Home.
          interpretation: { is: { safetyFlag: false } },
        },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          createdAt: true,
          interpretation: { select: { content: true } },
          symbols: { orderBy: { position: 'asc' }, select: { keyword: true } },
          images: {
            where: { status: 'ready', r2Key: { not: null } },
            orderBy: { version: 'desc' },
            take: 1,
            select: { r2Key: true },
          },
        },
      }),
      this.prisma.librarySymbol.findMany({
        where: { published: true },
        select: { slug: true, title: true, synonyms: true, description: true, imageKey: true },
      }),
    ]);

    const stored = last?.interpretation
      ? StoredContentSchema.safeParse(last.interpretation.content)
      : null;
    const plans = homeCards({
      now,
      timeZone,
      week,
      lastDream: last && {
        id: last.id,
        title: last.title,
        createdAt: last.createdAt,
        forYou: stored?.success ? stored.data.forYou : null,
        symbols: last.symbols.map((s) => s.keyword),
        hasImage: last.images.length > 0,
      },
      library: library.map((s) => ({ ...s, hasImage: s.imageKey !== null })),
    });

    const imageKeys = new Map<string, string>();
    for (const s of library) if (s.imageKey) imageKeys.set(`library:${s.slug}`, s.imageKey);
    const dreamImage = last?.images[0]?.r2Key;
    if (last && dreamImage)
      imageKeys.set(`dream:${last.id}`, storageKeys.imageVariant(dreamImage, IMAGE_WIDTHS.preview));

    return { cards: await Promise.all(plans.map((plan) => this.toCard(plan, imageKeys))) };
  }

  private async toCard(plan: HomeCardPlan, imageKeys: Map<string, string>): Promise<HomeCard> {
    const image = plan.image;
    const key = image
      ? imageKeys.get('library' in image ? `library:${image.library}` : `dream:${image.dream}`)
      : undefined;
    const action = plan.action;
    return {
      id: plan.id,
      kind: plan.kind,
      overline: plan.overline,
      title: plan.title,
      text: plan.text,
      imageUrl: key ? await this.storage.url(key) : null,
      action: action && {
        label: action.label,
        target: action.target,
        dreamId: action.dreamId,
        slug: action.slug,
        url: action.path ? new URL(action.path, this.config.get('WEB_SITE_URL')).toString() : null,
      },
    };
  }
}
