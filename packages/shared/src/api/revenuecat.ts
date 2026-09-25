import { z } from 'zod';

/*
  RevenueCat webhook (POST /v1/webhooks/revenuecat). Only the fields the API
  reads are declared; everything else RevenueCat sends passes through (loose
  objects), so a new field on their side never fails a delivery.
*/

export const REVENUECAT_EVENT_TYPES = [
  'TEST',
  'INITIAL_PURCHASE',
  'RENEWAL',
  'CANCELLATION',
  'UNCANCELLATION',
  'NON_RENEWING_PURCHASE',
  'SUBSCRIPTION_PAUSED',
  'EXPIRATION',
  'BILLING_ISSUE',
  'PRODUCT_CHANGE',
  'TRANSFER',
  'SUBSCRIPTION_EXTENDED',
  'TEMPORARY_ENTITLEMENT_GRANT',
  'REFUND_REVERSED',
] as const;

const ms = z.number().int().nullable().optional();

export const RevenueCatEventSchema = z.looseObject({
  id: z.string().min(1).max(200),
  /** A type this API does not know yet is journaled and ignored, never refused. */
  type: z.string().min(1).max(60),
  app_user_id: z.string().max(200).optional(),
  original_app_user_id: z.string().max(200).nullable().optional(),
  aliases: z.array(z.string()).nullable().optional(),
  transferred_from: z.array(z.string()).nullable().optional(),
  transferred_to: z.array(z.string()).nullable().optional(),
  product_id: z.string().nullable().optional(),
  new_product_id: z.string().nullable().optional(),
  entitlement_ids: z.array(z.string()).nullable().optional(),
  /** TRIAL | INTRO | NORMAL | PROMOTIONAL | PREPAID */
  period_type: z.string().nullable().optional(),
  purchased_at_ms: ms,
  expiration_at_ms: ms,
  grace_period_expiration_at_ms: ms,
  event_timestamp_ms: z.number().int(),
  /** APP_STORE | PLAY_STORE | STRIPE | RC_BILLING | PADDLE | PROMOTIONAL | ... */
  store: z.string().nullable().optional(),
  environment: z.enum(['SANDBOX', 'PRODUCTION']).catch('PRODUCTION'),
  /** CANCELLATION: UNSUBSCRIBE | BILLING_ERROR | DEVELOPER_INITIATED | PRICE_INCREASE | CUSTOMER_SUPPORT (refund) | UNKNOWN */
  cancel_reason: z.string().nullable().optional(),
  expiration_reason: z.string().nullable().optional(),
  is_trial_conversion: z.boolean().nullable().optional(),
});
export type RevenueCatEvent = z.infer<typeof RevenueCatEventSchema>;

export const RevenueCatWebhookSchema = z.looseObject({
  api_version: z.string().optional(),
  event: RevenueCatEventSchema,
});
export type RevenueCatWebhook = z.infer<typeof RevenueCatWebhookSchema>;

/** The webhook's answer - RevenueCat only reads the status; the body helps debugging. */
export const RevenueCatWebhookResultSchema = z.object({
  outcome: z.enum(['applied', 'stale', 'ignored', 'unknown_user', 'duplicate']),
});
export type RevenueCatWebhookResult = z.infer<typeof RevenueCatWebhookResultSchema>;
