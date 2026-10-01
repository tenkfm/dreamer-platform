import { z } from 'zod';

/**
 * Every machine-readable error code the API answers with. The iOS app branches
 * on `code`, never on the message - so a code, once shipped, keeps its meaning
 * (a new meaning gets a new code).
 */
export const API_ERROR_CODES = [
  'VALIDATION_FAILED',
  'AUTH_REQUIRED',
  'AUTH_INVALID_TOKEN',
  'AUTH_LINK_EXPIRED',
  'PREMIUM_REQUIRED',
  'RATE_LIMITED',
  'ATTESTATION_REQUIRED',
  'NOT_FOUND',
  'CONFLICT',
  'DREAM_FAILED',
  'TTS_UNAVAILABLE',
  'PROVIDER_UNAVAILABLE',
  'LIMIT_REACHED',
  'BOT_CHECK_FAILED',
  'INTERNAL_ERROR',
] as const;
export const ApiErrorCodeSchema = z.enum(API_ERROR_CODES);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

/** The HTTP status each code is sent with. */
export const API_ERROR_STATUS: Record<ApiErrorCode, number> = {
  VALIDATION_FAILED: 400,
  AUTH_REQUIRED: 401,
  AUTH_INVALID_TOKEN: 401,
  AUTH_LINK_EXPIRED: 401,
  PREMIUM_REQUIRED: 402,
  RATE_LIMITED: 429,
  ATTESTATION_REQUIRED: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  DREAM_FAILED: 422,
  TTS_UNAVAILABLE: 503,
  PROVIDER_UNAVAILABLE: 503,
  LIMIT_REACHED: 429,
  /** The web interpreter's Cloudflare Turnstile check failed - show the check again. */
  BOT_CHECK_FAILED: 403,
  INTERNAL_ERROR: 500,
};

/** `{ "error": { "code": "PREMIUM_REQUIRED", "message": "...", "details": {} } }` */
export const ApiErrorBodySchema = z.object({
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBodySchema>;

/** Details of VALIDATION_FAILED: which field, and what was wrong with it. */
export const ValidationIssueSchema = z.object({ path: z.string(), message: z.string() });
export type ValidationIssue = z.infer<typeof ValidationIssueSchema>;

/** Daily anti-abuse limits on AI work, per user (values in the API config). */
export const AI_DAILY_LIMITS = [
  'interpretations_per_day',
  'image_regen_per_day',
  'tts_alt_per_day',
] as const;
export const AiDailyLimitSchema = z.enum(AI_DAILY_LIMITS);
export type AiDailyLimit = z.infer<typeof AiDailyLimitSchema>;

/**
 * Details of RATE_LIMITED (also sent as the `Retry-After` header). A daily AI
 * limit adds which one, its size and when it resets - midnight in the user's
 * time zone - so the app can say "come back tomorrow" instead of "try later".
 */
export const RateLimitDetailsSchema = z.object({
  retryAfterSec: z.number().int().min(1),
  limit: AiDailyLimitSchema.optional(),
  max: z.number().int().min(1).optional(),
  resetAt: z.iso.datetime().optional(),
});
export type RateLimitDetails = z.infer<typeof RateLimitDetailsSchema>;
