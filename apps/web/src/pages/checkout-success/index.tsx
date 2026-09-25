import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { hasAccess, PlanIdSchema } from '@dreamer/shared/web';
import { useSubscription } from '@/entities/subscription';
import { queryKeys } from '@/shared/api/query-keys';
import { env } from '@/shared/config/env';
import { paths } from '@/shared/config/paths';
import { track } from '@/shared/lib/analytics';
import { PrimaryButton, SparkleIcon, StatusView, TextLinkButton } from '@/shared/ui';

const GIVE_UP_MS = 20_000;

/**
 * Back from Stripe Checkout. The subscription is activated by webhook, which
 * may land a moment after the redirect - so this polls until access shows up.
 */
export function CheckoutSuccessPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [timedOut, setTimedOut] = useState(false);
  const subscription = useSubscription();
  const done = useRef(false);
  const active = hasAccess(subscription.data);

  useEffect(() => {
    if (active || timedOut) return;
    const poll = window.setInterval(() => void subscription.refetch(), 1500);
    const giveUp = window.setTimeout(() => setTimedOut(true), GIVE_UP_MS);
    return () => {
      window.clearInterval(poll);
      window.clearTimeout(giveUp);
    };
  }, [active, timedOut, subscription]);

  useEffect(() => {
    if (!active || done.current || !subscription.data) return;
    done.current = true;
    const plan = PlanIdSchema.safeParse(params.get('plan'));
    track('subscription_started', {
      plan: plan.success ? plan.data : (subscription.data.plan ?? 'YEARLY'),
      trial: subscription.data.status === 'TRIALING',
    });
    void client
      .invalidateQueries({ queryKey: queryKeys.session })
      .then(() => navigate(paths.today, { replace: true }));
  }, [active, subscription.data, params, client, navigate]);

  if (timedOut && !active) {
    return (
      <StatusView
        glyph={<SparkleIcon size={40} />}
        title="This is taking longer than usual"
        description="Your payment went through Stripe, but we haven’t heard back yet. It usually takes a few seconds."
        actions={
          <>
            <PrimaryButton
              onClick={() => {
                setTimedOut(false);
                void subscription.refetch();
              }}
            >
              Try again
            </PrimaryButton>
            <TextLinkButton onClick={() => window.location.assign(`mailto:${env.supportEmail}`)}>
              Contact support
            </TextLinkButton>
          </>
        }
      />
    );
  }
  return (
    <StatusView
      spinning
      glyph={<SparkleIcon size={40} />}
      title="Welcome to Dreamer"
      description="Setting up your journal…"
    />
  );
}
