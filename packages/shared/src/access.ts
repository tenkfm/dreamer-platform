import type { SubscriptionStatus } from './enums';
import type { Subscription } from './schemas';

const ACCESS_STATUSES: ReadonlySet<SubscriptionStatus> = new Set(['TRIALING', 'ACTIVE']);

/** Access to the app = an active or trialing subscription (docs/01, Monetization). */
export function hasAccess(subscription: Pick<Subscription, 'status'> | null | undefined): boolean {
  return !!subscription && ACCESS_STATUSES.has(subscription.status);
}
