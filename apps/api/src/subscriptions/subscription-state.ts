import {
  ENTITLEMENT,
  planForProduct,
  type PlanId,
  type RevenueCatEvent,
  type Store,
  type SubscriptionStatus,
} from '@dreamer/shared';
import type { Subscription } from '@prisma/client';

/** What the subscriptions table holds for one user. */
export interface SubscriptionState {
  status: SubscriptionStatus;
  plan: PlanId | null;
  productId: string | null;
  store: Store | null;
  periodType: string | null;
  expiresAt: Date | null;
  willRenew: boolean;
  environment: string | null;
  lastEventAt: Date | null;
}

export type EventOutcome =
  | { outcome: 'applied'; next: SubscriptionState }
  | { outcome: 'stale' | 'ignored'; reason: string };

export function toState(row: Subscription | null): SubscriptionState | null {
  if (!row) return null;
  return {
    status: row.status,
    plan: row.plan,
    productId: row.productId,
    store: row.store,
    periodType: row.periodType,
    expiresAt: row.expiresAt,
    willRenew: row.willRenew,
    environment: row.environment,
    lastEventAt: row.lastEventAt,
  };
}

export const NO_SUBSCRIPTION: SubscriptionState = {
  status: 'none',
  plan: null,
  productId: null,
  store: null,
  periodType: null,
  expiresAt: null,
  willRenew: false,
  environment: null,
  lastEventAt: null,
};

const STORES: Record<string, Store> = {
  APP_STORE: 'appStore',
  MAC_APP_STORE: 'appStore',
  PLAY_STORE: 'playStore',
  STRIPE: 'web',
  RC_BILLING: 'web',
  PADDLE: 'web',
  PROMOTIONAL: 'promotional',
};

const date = (ms: number | null | undefined) => (ms ? new Date(ms) : null);

/** Events that (re)grant access for the period in `expiration_at_ms`. */
const GRANTING = new Set([
  'INITIAL_PURCHASE',
  'RENEWAL',
  'UNCANCELLATION',
  'SUBSCRIPTION_EXTENDED',
  'TEMPORARY_ENTITLEMENT_GRANT',
  'REFUND_REVERSED',
]);

/**
 * The subscription after one RevenueCat event. Pure: the journal, the lock and
 * the write are the service's.
 *
 * Every event carries the subscription as RevenueCat sees it at that moment
 * (product, period type, expiration), so each one sets the whole state rather
 * than patching it. Events can arrive out of order: one older than the last
 * applied is `stale` and changes nothing.
 */
export function applyEvent(
  current: SubscriptionState | null,
  event: RevenueCatEvent,
): EventOutcome {
  const prev = current ?? NO_SUBSCRIPTION;
  const eventAt = new Date(event.event_timestamp_ms);
  if (prev.lastEventAt && eventAt < prev.lastEventAt)
    return { outcome: 'stale', reason: `older than ${prev.lastEventAt.toISOString()}` };

  const entitlements = event.entitlement_ids ?? [];
  if (entitlements.length > 0 && !entitlements.includes(ENTITLEMENT))
    return { outcome: 'ignored', reason: `entitlements ${entitlements.join(',')}` };

  const base: SubscriptionState = {
    ...prev,
    plan: planForProduct(event.product_id) ?? prev.plan,
    productId: event.product_id ?? prev.productId,
    store: (event.store && STORES[event.store]) || prev.store,
    periodType: event.period_type?.toLowerCase() ?? prev.periodType,
    expiresAt: date(event.expiration_at_ms) ?? prev.expiresAt,
    environment: event.environment,
    lastEventAt: eventAt,
  };
  const inTrial = event.period_type === 'TRIAL';

  if (GRANTING.has(event.type)) {
    return {
      outcome: 'applied',
      next: {
        ...base,
        status: inTrial ? 'trialing' : 'active',
        // A temporary grant (store outage) never renews by itself.
        willRenew:
          event.type === 'TEMPORARY_ENTITLEMENT_GRANT'
            ? false
            : event.type === 'SUBSCRIPTION_EXTENDED'
              ? prev.willRenew || prev.status === 'none'
              : true,
      },
    };
  }

  switch (event.type) {
    case 'CANCELLATION':
      // A refund (Apple support) takes access away at once; any other
      // cancellation only turns auto-renew off - the paid period stays.
      if (event.cancel_reason === 'CUSTOMER_SUPPORT')
        return {
          outcome: 'applied',
          next: {
            ...base,
            status: 'expired',
            willRenew: false,
            expiresAt: base.expiresAt ?? eventAt,
          },
        };
      return { outcome: 'applied', next: { ...base, status: 'cancelled', willRenew: false } };

    case 'BILLING_ISSUE': {
      // The store keeps retrying. With a grace period the user keeps access until it ends.
      const graceEnds = date(event.grace_period_expiration_at_ms);
      if (graceEnds && graceEnds > eventAt)
        return {
          outcome: 'applied',
          next: { ...base, status: 'gracePeriod', expiresAt: graceEnds },
        };
      return { outcome: 'applied', next: { ...base, status: 'billingIssue' } };
    }

    case 'EXPIRATION':
      return { outcome: 'applied', next: { ...base, status: 'expired', willRenew: false } };

    case 'PRODUCT_CHANGE':
      // Informational: the change takes effect with the next RENEWAL, which carries the new product.
      return { outcome: 'ignored', reason: `product change to ${event.new_product_id ?? '?'}` };

    default:
      // TEST, NON_RENEWING_PURCHASE (no such products), SUBSCRIPTION_PAUSED (Android), new types.
      return { outcome: 'ignored', reason: `type ${event.type}` };
  }
}
