import type { ThrottlerModuleOptions } from '@nestjs/throttler';

/**
 * Global request budget per client IP. Tight limits on the expensive and the
 * guessable endpoints (sign-in, AI) are set per route with @Throttle; this is
 * the floor under everything else.
 */
export const DEFAULT_THROTTLE: ThrottlerModuleOptions = {
  throttlers: [{ name: 'default', ttl: 60_000, limit: 120 }],
};

/** Sign-in endpoints: guessable, so a tighter budget per IP. */
export const AUTH_THROTTLE = { default: { limit: 10, ttl: 60_000 } };
