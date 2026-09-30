import { ENTITLEMENT, planForProduct, type Store, type SubscriptionStatus } from '@dreamer/shared';
import type { RevenueCatCustomer, RevenueCatSubscription } from '../integrations/revenuecat.client';
import type { SubscriptionState } from './subscription-state';

const STORES: Record<string, Store> = {
  app_store: 'appStore',
  mac_app_store: 'appStore',
  play_store: 'playStore',
  stripe: 'web',
  rc_billing: 'web',
  paddle: 'web',
  promotional: 'promotional',
};

const at = (ms: number | null | undefined) => (typeof ms === 'number' ? new Date(ms) : null);
const premium = (s: RevenueCatSubscription) =>
  (s.entitlements?.items ?? []).some((e) => e.lookup_key === ENTITLEMENT);

/** API v2's subscription status, in our words. */
function statusOf(s: RevenueCatSubscription): SubscriptionStatus {
  switch (s.status) {
    case 'trialing':
      return 'trialing';
    case 'active':
      return s.auto_renewal_status === 'will_not_renew' ? 'cancelled' : 'active';
    case 'in_grace_period':
      return 'gracePeriod';
    case 'in_billing_retry':
      return 'billingIssue';
    // expired, paused, incomplete, unknown: no access.
    default:
      return 'expired';
  }
}

/**
 * The subscription as RevenueCat's API v2 sees it, or null when the user has
 * no premium. The premium subscription that gives access wins (the latest to
 * end, if several); without one, an active premium entitlement with no
 * subscription behind it (a lifetime or a grant) counts as active.
 * `lastEventAt` stays null: this is a snapshot, not an event, and must not
 * hold back the webhooks that follow.
 */
export function stateFromCustomer(
  customer: RevenueCatCustomer | null,
  now = new Date(),
): SubscriptionState | null {
  if (!customer) return null;
  const subs = customer.subscriptions
    .filter(premium)
    .sort((a, b) => (b.current_period_ends_at ?? 0) - (a.current_period_ends_at ?? 0));
  const sub = subs.find((s) => s.gives_access) ?? subs[0];
  if (sub) {
    const status = statusOf(sub);
    const renews = sub.auto_renewal_status === 'will_renew';
    return {
      status,
      plan: planForProduct(sub.productStoreId),
      productId: sub.productStoreId,
      store: (sub.store && STORES[sub.store]) || null,
      periodType: status === 'trialing' ? 'trial' : 'normal',
      expiresAt: at(sub.current_period_ends_at ?? sub.ends_at),
      willRenew: renews && status !== 'expired',
      environment: sub.environment ? sub.environment.toUpperCase() : null,
      lastEventAt: null,
    };
  }
  const grant = customer.activeEntitlements.find((e) => e.lookupKey === ENTITLEMENT);
  if (!grant) return null;
  const expiresAt = at(grant.expiresAt);
  if (expiresAt && expiresAt <= now) return null;
  return {
    status: 'active',
    plan: null,
    productId: null,
    store: 'promotional',
    periodType: 'normal',
    expiresAt,
    willRenew: false,
    environment: null,
    lastEventAt: null,
  };
}
