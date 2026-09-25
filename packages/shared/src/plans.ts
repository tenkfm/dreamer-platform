import type { PlanId } from './enums';
import type { Plan } from './schemas';

/**
 * The plan catalogue. Stripe owns the real prices (STRIPE_PRICE_*); these are
 * the amounts the paywall promises, and the API refuses to start a checkout for
 * a price that disagrees with them.
 */
export const PLANS: Record<PlanId, Plan> = {
  YEARLY: {
    id: 'YEARLY',
    title: 'Yearly',
    priceCents: 3999,
    currency: 'USD',
    interval: 'year',
    trialDays: 7,
  },
  WEEKLY: {
    id: 'WEEKLY',
    title: 'Weekly',
    priceCents: 699,
    currency: 'USD',
    interval: 'week',
    trialDays: 0,
  },
};

/** Default selection on the paywall. */
export const DEFAULT_PLAN: PlanId = 'YEARLY';

/** "$39.99" */
export function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/**
 * Yearly price spread over twelve months, rounded down so the promise is never
 * larger than the charge ($39.99 -> "$3.33").
 */
export function monthlyEquivalentCents(plan: Plan): number {
  const months = plan.interval === 'year' ? 12 : 12 / 52;
  return Math.floor(plan.priceCents / months);
}
