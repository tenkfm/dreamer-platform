import type { Session } from '@dreamer/shared/web';
import type { PaywallMode } from '@/shared/config/env';
import { paths } from '@/shared/config/paths';

/*
  Route rules as pure functions, so they can be tested without rendering.
  The client guards are for experience only - the API remains the authority
  and answers 401 / 402 on its own.
*/

export interface AccessContext {
  session: Session | null;
  paywallMode: PaywallMode;
  /** Soft paywall closed this session. */
  paywallDismissed: boolean;
}

/** Where "/" leads: the app with access, the paywall without, the welcome signed out. */
export function entryPath({ session, paywallMode, paywallDismissed }: AccessContext): string {
  if (!session) return paths.welcome;
  if (session.hasAccess || (paywallMode === 'soft' && paywallDismissed)) return paths.today;
  return paths.paywall;
}

export type AccessDecision = 'allow' | 'sign-in' | 'paywall';

/** The app itself (Today, Journal, Library, the record flow) needs a session and access. */
export function appAccess({
  session,
  paywallMode,
  paywallDismissed,
}: AccessContext): AccessDecision {
  if (!session) return 'sign-in';
  if (session.hasAccess) return 'allow';
  return paywallMode === 'soft' && paywallDismissed ? 'allow' : 'paywall';
}
