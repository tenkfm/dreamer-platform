import { describe, expect, it } from 'vitest';
import type { RevenueCatSubscription } from '../integrations/revenuecat.client';
import { stateFromCustomer } from './revenuecat-customer';

const now = new Date('2026-05-12T12:00:00Z');
const later = Date.parse('2026-05-19T12:00:00Z');
const earlier = Date.parse('2026-05-10T12:00:00Z');

/** Shaped like a real API v2 subscription (recorded from the project, 2026-09-30). */
function sub(over: Partial<RevenueCatSubscription> = {}): RevenueCatSubscription {
  return {
    status: 'active',
    auto_renewal_status: 'will_renew',
    gives_access: true,
    current_period_ends_at: later,
    ends_at: null,
    store: 'app_store',
    environment: 'sandbox',
    product_id: 'prodd24fab8533',
    entitlements: { items: [{ lookup_key: 'premium' }] },
    productStoreId: 'dreamer.yearly',
    ...over,
  };
}
const customer = (subscriptions: RevenueCatSubscription[], activeEntitlements = []) => ({
  subscriptions,
  activeEntitlements,
});

describe('stateFromCustomer', () => {
  it('null for an unknown customer, or one without premium', () => {
    expect(stateFromCustomer(null, now)).toBeNull();
    expect(stateFromCustomer(customer([]), now)).toBeNull();
    expect(
      stateFromCustomer(
        customer([sub({ entitlements: { items: [{ lookup_key: 'other' }] } })]),
        now,
      ),
    ).toBeNull();
  });

  it('a trial right after the purchase', () => {
    expect(stateFromCustomer(customer([sub({ status: 'trialing' })]), now)).toMatchObject({
      status: 'trialing',
      plan: 'yearly',
      productId: 'dreamer.yearly',
      store: 'appStore',
      periodType: 'trial',
      environment: 'SANDBOX',
      willRenew: true,
      expiresAt: new Date(later),
      lastEventAt: null,
    });
  });

  it('active, cancelled (runs to its end), billing trouble, expired', () => {
    expect(stateFromCustomer(customer([sub()]), now)?.status).toBe('active');
    expect(
      stateFromCustomer(customer([sub({ auto_renewal_status: 'will_not_renew' })]), now),
    ).toMatchObject({ status: 'cancelled', willRenew: false });
    expect(stateFromCustomer(customer([sub({ status: 'in_grace_period' })]), now)?.status).toBe(
      'gracePeriod',
    );
    expect(stateFromCustomer(customer([sub({ status: 'in_billing_retry' })]), now)?.status).toBe(
      'billingIssue',
    );
    expect(
      stateFromCustomer(
        customer([
          sub({ status: 'expired', gives_access: false, current_period_ends_at: earlier }),
        ]),
        now,
      ),
    ).toMatchObject({ status: 'expired', willRenew: false });
  });

  it('the subscription that gives access wins over an old expired one', () => {
    const old = sub({
      status: 'expired',
      gives_access: false,
      productStoreId: 'dreamer.weekly',
      current_period_ends_at: earlier,
    });
    expect(stateFromCustomer(customer([old, sub()]), now)).toMatchObject({
      status: 'active',
      plan: 'yearly',
    });
  });

  it('a grant without a subscription (promotional, lifetime) is active until it ends', () => {
    expect(
      stateFromCustomer(
        { subscriptions: [], activeEntitlements: [{ lookupKey: 'premium', expiresAt: later }] },
        now,
      ),
    ).toMatchObject({
      status: 'active',
      store: 'promotional',
      plan: null,
      expiresAt: new Date(later),
    });
    expect(
      stateFromCustomer(
        { subscriptions: [], activeEntitlements: [{ lookupKey: 'premium', expiresAt: null }] },
        now,
      ),
    ).toMatchObject({ status: 'active', expiresAt: null });
    expect(
      stateFromCustomer(
        { subscriptions: [], activeEntitlements: [{ lookupKey: 'other', expiresAt: null }] },
        now,
      ),
    ).toBeNull();
  });

  it('a promotional grant shows up as a subscription too (API v2 does that)', () => {
    const promo = sub({
      store: 'promotional',
      product_id: null,
      productStoreId: null,
      auto_renewal_status: 'will_not_renew',
      environment: 'production',
    });
    expect(stateFromCustomer(customer([promo]), now)).toMatchObject({
      status: 'cancelled',
      store: 'promotional',
      plan: null,
      environment: 'PRODUCTION',
    });
  });
});
