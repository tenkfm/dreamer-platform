import { formatPrice, monthlyEquivalentCents, type Plan } from '@dreamer/shared/web';

/** Paywall wording of a plan, derived from its price so copy and charge can never disagree. */
export function planCopy(plan: Plan) {
  const price = formatPrice(plan.priceCents);
  if (plan.interval === 'year') {
    return {
      subtitle: `${formatPrice(monthlyEquivalentCents(plan))} a month, billed yearly`,
      badge: plan.trialDays ? `${plan.trialDays} days free` : null,
      cta: plan.trialDays ? `Try ${plan.trialDays} days free` : `Subscribe for ${price} a year`,
      terms: plan.trialDays
        ? `Free for ${plan.trialDays} days, then ${price} a year. We remind you 2 days before it ends. Cancel anytime.`
        : `Renews every year until you cancel. Cancel anytime.`,
      price,
    };
  }
  return {
    subtitle: 'Billed every week',
    badge: null,
    cta: `Subscribe for ${price} a week`,
    terms: 'Renews every week until you cancel. Cancel anytime.',
    price,
  };
}
