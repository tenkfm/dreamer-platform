import { describe, expect, it } from 'vitest';
import { stateFromSubscriber } from './revenuecat-subscriber';

const now = new Date('2026-05-12T12:00:00Z');
const later = '2026-05-19T12:00:00Z';
const earlier = '2026-05-10T12:00:00Z';

function subscriber(sub: Record<string, unknown>, entitlement: Record<string, unknown> = {}) {
  return {
    entitlements: {
      premium: { expires_date: later, product_identifier: 'dreamer.yearly', ...entitlement },
    },
    subscriptions: {
      'dreamer.yearly': {
        expires_date: later,
        period_type: 'normal',
        store: 'app_store',
        is_sandbox: true,
        unsubscribe_detected_at: null,
        billing_issues_detected_at: null,
        ...sub,
      },
    },
  };
}

describe('stateFromSubscriber', () => {
  it('null without the premium entitlement or for garbage', () => {
    expect(stateFromSubscriber({ entitlements: {}, subscriptions: {} }, now)).toBeNull();
    expect(stateFromSubscriber({ entitlements: { other: {} } }, now)).toBeNull();
    expect(stateFromSubscriber(null, now)).toBeNull();
  });

  it('a trial right after the purchase', () => {
    expect(stateFromSubscriber(subscriber({ period_type: 'trial' }), now)).toMatchObject({
      status: 'trialing',
      plan: 'yearly',
      store: 'appStore',
      environment: 'SANDBOX',
      willRenew: true,
      expiresAt: new Date(later),
      lastEventAt: null,
    });
  });

  it('active, cancelled, refunded, expired', () => {
    expect(stateFromSubscriber(subscriber({}), now)?.status).toBe('active');
    expect(
      stateFromSubscriber(subscriber({ unsubscribe_detected_at: earlier }), now),
    ).toMatchObject({
      status: 'cancelled',
      willRenew: false,
    });
    expect(stateFromSubscriber(subscriber({ refunded_at: earlier }), now)?.status).toBe('expired');
    expect(
      stateFromSubscriber(subscriber({ expires_date: earlier }, { expires_date: earlier }), now)
        ?.status,
    ).toBe('expired');
  });

  it('billing trouble: grace period while it lasts, billing issue after', () => {
    const grace = stateFromSubscriber(
      subscriber(
        { billing_issues_detected_at: earlier, expires_date: earlier },
        { expires_date: earlier, grace_period_expires_date: later },
      ),
      now,
    );
    expect(grace).toMatchObject({ status: 'gracePeriod', expiresAt: new Date(later) });
    const lapsed = stateFromSubscriber(
      subscriber(
        { billing_issues_detected_at: earlier, expires_date: earlier },
        { expires_date: earlier },
      ),
      now,
    );
    expect(lapsed?.status).toBe('billingIssue');
  });

  it('a grant without an end (promotional lifetime) is active', () => {
    const state = stateFromSubscriber(
      {
        entitlements: {
          premium: { expires_date: null, product_identifier: 'rc_promo_premium_lifetime' },
        },
      },
      now,
    );
    expect(state).toMatchObject({ status: 'active', plan: null, expiresAt: null });
  });
});
