import { useMutation, useQueryClient } from '@tanstack/react-query';
import { hasAccess, type PlanId } from '@dreamer/shared/web';
import { useNavigate } from 'react-router-dom';
import { useGateways } from '@/data';
import { queryKeys } from '@/shared/api/query-keys';
import { track } from '@/shared/lib/analytics';
import { isInternalUrl } from '@/shared/lib/navigation';

/** Follows a redirect the API handed us: same-app paths through the router, Stripe by full navigation. */
function useRedirect() {
  const navigate = useNavigate();
  return (url: string) => {
    if (isInternalUrl(url)) navigate(url);
    else window.location.assign(url);
  };
}

/** Paywall CTA: opens Stripe Checkout for the plan (mock: activates it after 0.8 s). */
export function useStartCheckout() {
  const { billing } = useGateways();
  const redirect = useRedirect();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (plan: PlanId) => {
      track('checkout_started', { plan });
      return billing.startCheckout(plan);
    },
    onSuccess: ({ url }) => {
      void client.invalidateQueries({ queryKey: queryKeys.subscription });
      redirect(url);
    },
  });
}

/** Settings -> Subscription: the Stripe Customer Portal. */
export function useOpenBillingPortal() {
  const { billing } = useGateways();
  const redirect = useRedirect();
  return useMutation({
    mutationFn: () => billing.portalUrl(),
    onSuccess: ({ url }) => redirect(url),
  });
}

/**
 * "Restore purchases": asks the API to re-check the subscription for this
 * account's email and reports whether access came back.
 */
export function useRestorePurchases() {
  const { billing } = useGateways();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const subscription = await billing.subscription();
      client.setQueryData(queryKeys.subscription, subscription);
      await client.invalidateQueries({ queryKey: queryKeys.session });
      return hasAccess(subscription);
    },
  });
}
