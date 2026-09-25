import { Injectable, Logger } from '@nestjs/common';
import { isPremiumStatus, type PaywallVariant, type Subscription } from '@dreamer/shared';
import { RevenueCatClient } from '../integrations/revenuecat.client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { stateFromSubscriber } from './revenuecat-subscriber';
import { toState, type SubscriptionState } from './subscription-state';

const cacheKey = (userId: string) => `rc:subscriber:${userId}`;

/** How long an answer of the RevenueCat API is trusted (docs/01: 60 s). */
export const REVENUECAT_CACHE_SEC = 60;

/**
 * Whether a user has premium. The table (kept by the webhooks) answers first;
 * when it says no, RevenueCat's REST API is asked - right after a purchase
 * the app is faster than the webhook. A premium answer is written to the
 * table (the next check is local); every answer is cached for 60 s, so a free
 * user's requests do not each call RevenueCat.
 */
@Injectable()
export class PremiumService {
  private readonly logger = new Logger(PremiumService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly revenueCat: RevenueCatClient,
  ) {}

  async state(userId: string, now = new Date()): Promise<SubscriptionState | null> {
    const local = toState(await this.prisma.subscription.findUnique({ where: { userId } }));
    if (local && isPremiumStatus(local.status, local.expiresAt, now)) return local;
    const remote = await this.fromRevenueCat(userId, now);
    return remote ?? local;
  }

  async isPremium(userId: string, now = new Date()): Promise<boolean> {
    const state = await this.state(userId, now);
    return !!state && isPremiumStatus(state.status, state.expiresAt, now);
  }

  /** GET /v1/subscription; the free tier's part comes from PaywallService. */
  async subscription(
    userId: string,
    free: { freeInterpretationsLeft: number; paywallVariant: PaywallVariant },
  ): Promise<Subscription> {
    const now = new Date();
    const state = await this.state(userId, now);
    const isPremium = !!state && isPremiumStatus(state.status, state.expiresAt, now);
    return {
      status: state?.status ?? 'none',
      isPremium,
      plan: state?.plan ?? null,
      store: state?.store ?? null,
      expiresAt: state?.expiresAt?.toISOString() ?? null,
      willRenew: state?.willRenew ?? false,
      freeInterpretationsLeft: isPremium ? 0 : free.freeInterpretationsLeft,
      paywallVariant: free.paywallVariant,
    };
  }

  private async fromRevenueCat(userId: string, now: Date): Promise<SubscriptionState | null> {
    const key = cacheKey(userId);
    const cached = await this.redis.client.get(key);
    if (cached !== null) return cached === 'none' ? null : this.revive(cached);
    if (!this.revenueCat.configured) return null;

    let state: SubscriptionState | null;
    try {
      state = stateFromSubscriber(await this.revenueCat.getSubscriber(userId), now);
    } catch (error) {
      // RevenueCat down: the table's answer stands; not cached, so the next request retries.
      this.logger.warn(`RevenueCat lookup failed: ${(error as Error).message}`);
      return null;
    }
    await this.redis.client.set(
      key,
      state ? JSON.stringify(state) : 'none',
      'EX',
      REVENUECAT_CACHE_SEC,
    );
    if (state && isPremiumStatus(state.status, state.expiresAt, now)) {
      await this.prisma.subscription.upsert({
        where: { userId },
        create: { userId, ...state },
        // lastEventAt is left as it is: the webhooks keep their order.
        update: { ...state, lastEventAt: undefined },
      });
      this.logger.log(`Premium for user ${userId} confirmed by RevenueCat before its webhook`);
    }
    return state;
  }

  private revive(json: string): SubscriptionState {
    const state = JSON.parse(json) as SubscriptionState;
    return {
      ...state,
      expiresAt: state.expiresAt ? new Date(state.expiresAt) : null,
      lastEventAt: state.lastEventAt ? new Date(state.lastEventAt) : null,
    };
  }

  /** After a webhook changed the state, the cached REST answer is out of date. */
  async forget(userId: string): Promise<void> {
    await this.redis.client.del(cacheKey(userId));
  }
}
