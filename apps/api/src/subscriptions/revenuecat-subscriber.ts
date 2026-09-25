import { ENTITLEMENT, planForProduct, type Store, type SubscriptionStatus } from '@dreamer/shared';
import { z } from 'zod';
import type { SubscriptionState } from './subscription-state';

/*
  The subscriber record of the RevenueCat REST API (GET /v1/subscribers/:id),
  only the fields the premium check reads.
*/
const date = z.string().nullable().optional();
const SubscriberSchema = z.looseObject({
  entitlements: z
    .record(
      z.string(),
      z.looseObject({
        expires_date: date,
        grace_period_expires_date: date,
        product_identifier: z.string().optional(),
      }),
    )
    .default({}),
  subscriptions: z
    .record(
      z.string(),
      z.looseObject({
        expires_date: date,
        grace_period_expires_date: date,
        period_type: z.string().nullable().optional(),
        store: z.string().nullable().optional(),
        unsubscribe_detected_at: date,
        billing_issues_detected_at: date,
        refunded_at: date,
        is_sandbox: z.boolean().optional(),
      }),
    )
    .default({}),
});

const STORES: Record<string, Store> = {
  app_store: 'appStore',
  mac_app_store: 'appStore',
  play_store: 'playStore',
  stripe: 'web',
  rc_billing: 'web',
  paddle: 'web',
  promotional: 'promotional',
};

const at = (value: string | null | undefined) => (value ? new Date(value) : null);

/**
 * The subscription as the REST API sees it, or null when the user never had
 * the premium entitlement. `lastEventAt` stays null: this is a snapshot, not
 * an event, and must not hold back the webhooks that follow.
 */
export function stateFromSubscriber(raw: unknown, now = new Date()): SubscriptionState | null {
  const parsed = SubscriberSchema.safeParse(raw);
  if (!parsed.success) return null;
  const entitlement = parsed.data.entitlements[ENTITLEMENT];
  if (!entitlement) return null;
  const productId = entitlement.product_identifier ?? null;
  const sub = (productId && parsed.data.subscriptions[productId]) || {};

  // Null expiry: a lifetime or promotional grant without an end.
  const expiresAt = at(entitlement.expires_date);
  const graceEnds = at(entitlement.grace_period_expires_date ?? sub.grace_period_expires_date);
  const live = !expiresAt || expiresAt > now;
  let status: SubscriptionStatus;
  if (sub.refunded_at) status = 'expired';
  else if (graceEnds && graceEnds > now && (sub.billing_issues_detected_at || !live))
    status = 'gracePeriod';
  else if (!live) status = sub.billing_issues_detected_at ? 'billingIssue' : 'expired';
  else if (sub.unsubscribe_detected_at) status = 'cancelled';
  else status = sub.period_type === 'trial' ? 'trialing' : 'active';

  return {
    status,
    plan: planForProduct(productId),
    productId,
    store: (sub.store && STORES[sub.store]) || null,
    periodType: sub.period_type ?? null,
    expiresAt: status === 'gracePeriod' ? graceEnds : expiresAt,
    willRenew: status === 'trialing' || status === 'active' || status === 'gracePeriod',
    environment: sub.is_sandbox === undefined ? null : sub.is_sandbox ? 'SANDBOX' : 'PRODUCTION',
    lastEventAt: null,
  };
}
