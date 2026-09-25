import { describe, expect, it } from 'vitest';
import { rcEvent, T0, trial } from '../../test/revenuecat';
import { applyEvent, NO_SUBSCRIPTION, type SubscriptionState } from './subscription-state';

const U = '7d0f3c2a-5b1e-4c8d-9a6f-2e4b8c1d3f5a';
const DAY = 86_400_000;

function run(...events: ReturnType<typeof rcEvent>[]): SubscriptionState {
  let state: SubscriptionState | null = null;
  for (const event of events) {
    const out = applyEvent(state, event);
    if (out.outcome === 'applied') state = out.next;
  }
  return state ?? NO_SUBSCRIPTION;
}

describe('applyEvent', () => {
  it('INITIAL_PURCHASE with a trial: trialing yearly on the App Store until the trial ends', () => {
    expect(run(trial(U))).toMatchObject({
      status: 'trialing',
      plan: 'yearly',
      productId: 'dreamer.yearly',
      store: 'appStore',
      periodType: 'trial',
      willRenew: true,
      environment: 'SANDBOX',
      expiresAt: new Date(T0 + 7 * DAY),
    });
  });

  it('INITIAL_PURCHASE of the weekly plan: active', () => {
    const state = run(rcEvent('INITIAL_PURCHASE', U, { product_id: 'dreamer.weekly' }));
    expect(state).toMatchObject({ status: 'active', plan: 'weekly' });
  });

  it('RENEWAL (trial converted): active with the new period', () => {
    const renewal = rcEvent('RENEWAL', U, { at: 10, is_trial_conversion: true });
    expect(run(trial(U), renewal)).toMatchObject({
      status: 'active',
      periodType: 'normal',
      expiresAt: new Date(renewal.expiration_at_ms!),
    });
  });

  it('CANCELLATION (auto-renew off): keeps access until expiry', () => {
    const state = run(
      trial(U),
      rcEvent('CANCELLATION', U, {
        at: 5,
        period_type: 'TRIAL',
        cancel_reason: 'UNSUBSCRIBE',
        expiration_at_ms: T0 + 7 * DAY,
      }),
    );
    expect(state).toMatchObject({
      status: 'cancelled',
      willRenew: false,
      expiresAt: new Date(T0 + 7 * DAY),
    });
  });

  it('CANCELLATION with CUSTOMER_SUPPORT is a refund: access ends at once', () => {
    const state = run(
      rcEvent('INITIAL_PURCHASE', U),
      rcEvent('CANCELLATION', U, {
        at: 60,
        cancel_reason: 'CUSTOMER_SUPPORT',
        expiration_at_ms: T0 + 60 * 60_000,
      }),
    );
    expect(state).toMatchObject({
      status: 'expired',
      willRenew: false,
      expiresAt: new Date(T0 + 60 * 60_000),
    });
  });

  it('REFUND_REVERSED gives the access back', () => {
    const state = run(
      rcEvent('INITIAL_PURCHASE', U),
      rcEvent('CANCELLATION', U, { at: 1, cancel_reason: 'CUSTOMER_SUPPORT' }),
      rcEvent('REFUND_REVERSED', U, { at: 2 }),
    );
    expect(state.status).toBe('active');
  });

  it('UNCANCELLATION turns auto-renew back on', () => {
    const state = run(
      rcEvent('INITIAL_PURCHASE', U),
      rcEvent('CANCELLATION', U, { at: 1, cancel_reason: 'UNSUBSCRIBE' }),
      rcEvent('UNCANCELLATION', U, { at: 2 }),
    );
    expect(state).toMatchObject({ status: 'active', willRenew: true });
  });

  it('BILLING_ISSUE: grace period with access while it lasts, billing issue without', () => {
    const grace = rcEvent('BILLING_ISSUE', U, {
      at: 1,
      grace_period_expiration_at_ms: T0 + 16 * DAY,
    });
    expect(run(rcEvent('INITIAL_PURCHASE', U), grace)).toMatchObject({
      status: 'gracePeriod',
      expiresAt: new Date(T0 + 16 * DAY),
    });
    const hard = rcEvent('BILLING_ISSUE', U, { at: 1, grace_period_expiration_at_ms: null });
    expect(run(rcEvent('INITIAL_PURCHASE', U), hard).status).toBe('billingIssue');
  });

  it('EXPIRATION ends it', () => {
    const state = run(
      rcEvent('INITIAL_PURCHASE', U),
      rcEvent('EXPIRATION', U, { at: 1, expiration_reason: 'UNSUBSCRIBE' }),
    );
    expect(state).toMatchObject({ status: 'expired', willRenew: false });
  });

  it('PRODUCT_CHANGE changes nothing until the RENEWAL with the new product', () => {
    const change = rcEvent('PRODUCT_CHANGE', U, { at: 1, new_product_id: 'dreamer.weekly' });
    expect(applyEvent(run(rcEvent('INITIAL_PURCHASE', U)), change).outcome).toBe('ignored');
    const state = run(
      rcEvent('INITIAL_PURCHASE', U),
      change,
      rcEvent('RENEWAL', U, { at: 2, product_id: 'dreamer.weekly' }),
    );
    expect(state).toMatchObject({ status: 'active', plan: 'weekly' });
  });

  it('SUBSCRIPTION_EXTENDED and TEMPORARY_ENTITLEMENT_GRANT grant access; the grant never renews', () => {
    expect(
      run(rcEvent('INITIAL_PURCHASE', U), rcEvent('SUBSCRIPTION_EXTENDED', U, { at: 1 })),
    ).toMatchObject({ status: 'active', willRenew: true });
    expect(run(rcEvent('TEMPORARY_ENTITLEMENT_GRANT', U))).toMatchObject({
      status: 'active',
      willRenew: false,
    });
  });

  it('ignores TEST, non-renewing purchases, pauses, unknown types and other entitlements', () => {
    for (const type of ['TEST', 'NON_RENEWING_PURCHASE', 'SUBSCRIPTION_PAUSED', 'SOMETHING_NEW'])
      expect(applyEvent(null, rcEvent(type, U)).outcome).toBe('ignored');
    expect(
      applyEvent(null, rcEvent('INITIAL_PURCHASE', U, { entitlement_ids: ['other'] })).outcome,
    ).toBe('ignored');
  });

  it('an event older than the last applied one is stale', () => {
    const state = run(rcEvent('EXPIRATION', U, { at: 10 }));
    const late = rcEvent('RENEWAL', U, { at: 5 });
    expect(applyEvent(state, late)).toMatchObject({ outcome: 'stale' });
  });

  it('maps the stores', () => {
    expect(run(rcEvent('INITIAL_PURCHASE', U, { store: 'RC_BILLING' })).store).toBe('web');
    expect(run(rcEvent('INITIAL_PURCHASE', U, { store: 'PROMOTIONAL' })).store).toBe('promotional');
    expect(run(rcEvent('INITIAL_PURCHASE', U, { store: 'AMAZON' })).store).toBeNull();
  });
});
