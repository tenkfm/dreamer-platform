import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useGateways, type AuthMode } from '@/data';
import { queryKeys } from '@/shared/api/query-keys';
import { paths } from '@/shared/config/paths';
import { track } from '@/shared/lib/analytics';
import { isInternalUrl } from '@/shared/lib/navigation';

export function useRequestMagicLink(mode: AuthMode) {
  const { auth } = useGateways();
  return useMutation({ mutationFn: (email: string) => auth.requestMagicLink(email.trim(), mode) });
}

/** Sends the browser to Google (mock: straight to the callback). */
export function useGoogleSignIn(mode: AuthMode) {
  const { auth } = useGateways();
  return (navigate: (to: string) => void) => {
    const url = auth.googleUrl(mode);
    if (isInternalUrl(url)) navigate(url);
    else window.location.assign(url);
  };
}

/**
 * Lands a magic link or Google sign-in: reads the session back, lets the caller
 * finish a new account (the quiz answers go onto the profile) and says where to
 * go next - Today with access, the paywall without.
 */
export function useCompleteSignIn({
  onNewAccount,
}: { onNewAccount?: () => Promise<unknown> } = {}) {
  const { auth } = useGateways();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (params: URLSearchParams) => {
      const session = await auth.completeSignIn(params);
      client.setQueryData(queryKeys.session, session);
      if ((params.get('mode') ?? 'signup') === 'signup') {
        // Not fatal: the answers stay in local storage and can be saved later.
        await onNewAccount?.().catch(() => undefined);
        track('account_created', {
          method: params.get('provider') === 'google' ? 'google' : 'email',
        });
      }
      return session.hasAccess ? paths.today : paths.paywall;
    },
  });
}

/** Ends the session and forgets every cached answer of the previous account. */
export function useSignOut() {
  const { auth } = useGateways();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => auth.signOut(),
    onSuccess: () => {
      client.clear();
      client.setQueryData(queryKeys.session, null);
    },
  });
}
