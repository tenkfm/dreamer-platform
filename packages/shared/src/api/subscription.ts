import { z } from 'zod';
import { IsoDateTimeSchema } from './common';

/** The one entitlement that unlocks the app (RevenueCat). */
export const ENTITLEMENT = 'premium';

export const PLAN_IDS = ['yearly', 'weekly'] as const;
export const PlanIdSchema = z.enum(PLAN_IDS);
export type PlanId = z.infer<typeof PlanIdSchema>;

/** App Store products (docs/00): yearly with a 7-day trial, weekly without. */
export const PLANS: Record<
  PlanId,
  { productId: string; priceUsd: number; trialDays: number; period: 'P1Y' | 'P1W' }
> = {
  yearly: { productId: 'dreamer.yearly', priceUsd: 39.99, trialDays: 7, period: 'P1Y' },
  weekly: { productId: 'dreamer.weekly', priceUsd: 6.99, trialDays: 0, period: 'P1W' },
};

export function planForProduct(productId: string | null | undefined): PlanId | null {
  if (!productId) return null;
  // Store product ids may carry a suffix (base plan ids, promo variants).
  const match = PLAN_IDS.find(
    (plan) =>
      productId === PLANS[plan].productId || productId.startsWith(`${PLANS[plan].productId}`),
  );
  return match ?? null;
}

export const SUBSCRIPTION_STATUSES = [
  'none',
  'trialing',
  'active',
  'gracePeriod',
  'billingIssue',
  'cancelled',
  'expired',
] as const;
export const SubscriptionStatusSchema = z.enum(SUBSCRIPTION_STATUSES);
export type SubscriptionStatus = z.infer<typeof SubscriptionStatusSchema>;

export const STORES = ['appStore', 'playStore', 'web', 'promotional'] as const;
export const StoreSchema = z.enum(STORES);
export type Store = z.infer<typeof StoreSchema>;

/**
 * Whether a status grants premium. `cancelled` still does until expiry (the
 * user paid for the period), `billingIssue` does not (the store has paused it).
 */
export function isPremiumStatus(
  status: SubscriptionStatus,
  expiresAt: Date | null,
  now: Date = new Date(),
): boolean {
  if (status === 'trialing' || status === 'active' || status === 'gracePeriod') return true;
  if (status === 'cancelled') return !!expiresAt && expiresAt > now;
  return false;
}

/**
 * The paywall experiment (US-03, US-13): `hard` shows the paywall before the
 * first interpretation, `oneFree` after it. Assigned once, at sign-up.
 */
export const PAYWALL_EXPERIMENT = 'paywall-free-interpretation';
export const PAYWALL_VARIANTS = ['hard', 'oneFree'] as const;
export const PaywallVariantSchema = z.enum(PAYWALL_VARIANTS);
export type PaywallVariant = z.infer<typeof PaywallVariantSchema>;

/** Interpretations a user without a subscription gets, per variant. */
export const FREE_INTERPRETATIONS: Record<PaywallVariant, number> = { hard: 0, oneFree: 1 };

/** GET /v1/subscription */
export const SubscriptionSchema = z.object({
  status: SubscriptionStatusSchema,
  isPremium: z.boolean(),
  plan: PlanIdSchema.nullable(),
  store: StoreSchema.nullable(),
  expiresAt: IsoDateTimeSchema.nullable(),
  willRenew: z.boolean(),
  /** Free interpretations left without a subscription (A/B "one free"), 0 on the hard paywall. */
  freeInterpretationsLeft: z.number().int().min(0),
  /** Where the app shows the paywall: before the first interpretation (`hard`) or after it (`oneFree`). */
  paywallVariant: PaywallVariantSchema,
});
export type Subscription = z.infer<typeof SubscriptionSchema>;
