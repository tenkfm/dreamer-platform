import { useQuery } from '@tanstack/react-query';
import { useGateways } from '@/data';
import { queryKeys } from '@/shared/api/query-keys';
import { createPersistedStore } from '@/shared/lib/persisted-store';

export function useSubscription(enabled = true) {
  const { billing } = useGateways();
  return useQuery({
    queryKey: queryKeys.subscription,
    queryFn: () => billing.subscription(),
    enabled,
  });
}

export function usePlans() {
  const { billing } = useGateways();
  return useQuery({
    queryKey: queryKeys.plans,
    queryFn: () => billing.plans(),
    staleTime: Infinity,
  });
}

export { planCopy } from './copy';

/**
 * Soft paywall only (phase 1 on mocks): the visitor closed the paywall this
 * session, so the app opens without a subscription.
 */
export const paywallDismissal = createPersistedStore(
  'dreamer.paywall-dismissed.v1',
  { dismissed: false },
  'session',
);
