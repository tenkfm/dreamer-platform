import { randomUUID } from 'node:crypto';
import type { RevenueCatEvent } from '@dreamer/shared';

export const WEBHOOK_AUTH = { Authorization: 'Bearer test-revenuecat-webhook' };

const DAY = 86_400_000;
export const T0 = Date.UTC(2026, 4, 12, 7, 12);

/**
 * A RevenueCat webhook event as their docs show it (sample payloads), with
 * the fields of our products. `at` is minutes after T0, to order a sequence.
 */
export function rcEvent(
  type: string,
  appUserId: string,
  over: Partial<RevenueCatEvent> & { at?: number } = {},
): RevenueCatEvent {
  const { at = 0, ...rest } = over;
  const now = T0 + at * 60_000;
  return {
    id: randomUUID().toUpperCase(),
    type,
    app_user_id: appUserId,
    original_app_user_id: appUserId,
    aliases: [appUserId],
    product_id: 'dreamer.yearly',
    entitlement_ids: ['premium'],
    period_type: 'NORMAL',
    purchased_at_ms: now,
    expiration_at_ms: now + 365 * DAY,
    event_timestamp_ms: now,
    store: 'APP_STORE',
    environment: 'SANDBOX',
    ...rest,
  };
}

export const trial = (userId: string, at = 0) =>
  rcEvent('INITIAL_PURCHASE', userId, {
    at,
    period_type: 'TRIAL',
    expiration_at_ms: T0 + at * 60_000 + 7 * DAY,
  });
