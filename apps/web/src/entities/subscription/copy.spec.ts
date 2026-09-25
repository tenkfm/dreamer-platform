import { describe, expect, it } from 'vitest';
import { PLANS } from '@dreamer/shared/web';
import { planCopy } from './copy';

describe('planCopy', () => {
  it('words the yearly plan as designed', () => {
    expect(planCopy(PLANS.YEARLY)).toEqual({
      subtitle: '$3.33 a month, billed yearly',
      badge: '7 days free',
      cta: 'Try 7 days free',
      terms:
        'Free for 7 days, then $39.99 a year. We remind you 2 days before it ends. Cancel anytime.',
      price: '$39.99',
    });
  });

  it('words the weekly plan as designed', () => {
    expect(planCopy(PLANS.WEEKLY)).toMatchObject({
      subtitle: 'Billed every week',
      badge: null,
      cta: 'Subscribe for $6.99 a week',
      terms: 'Renews every week until you cancel. Cancel anytime.',
    });
  });
});
