import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEFAULT_PLAN, PLANS, type PlanId } from '@dreamer/shared/web';
import { paywallDismissal, planCopy, usePlans } from '@/entities/subscription';
import { PlanPicker, useRestorePurchases, useStartCheckout } from '@/features/billing';
import { env } from '@/shared/config/env';
import { paths } from '@/shared/config/paths';
import { track } from '@/shared/lib/analytics';
import { useTransitionNavigate } from '@/shared/lib/navigation';
import {
  CheckBadge,
  CloseIcon,
  Enter,
  GlassCard,
  GlassIconButton,
  Logo,
  PrimaryButton,
  Screen,
  ScreenHeader,
  Spacer,
  useToast,
} from '@/shared/ui';

const PERKS = [
  'Personal interpretation in 3 lenses',
  'An image of every dream',
  'Private journal and recurring symbols',
  'Gentle morning reminders',
];

/** 06 Paywall - hard by default; soft on mocks so phase 1 can be walked through. */
export function PaywallPage() {
  const [plan, setPlan] = useState<PlanId>(DEFAULT_PLAN);
  const { data: plans = [PLANS.YEARLY, PLANS.WEEKLY] } = usePlans();
  const checkout = useStartCheckout();
  const restore = useRestorePurchases();
  const toast = useToast();
  const go = useTransitionNavigate();
  const selected = plans.find((p) => p.id === plan) ?? PLANS[plan];
  const copy = planCopy(selected);

  useEffect(() => track('paywall_viewed'), []);

  const close = () => {
    if (env.paywallMode === 'soft') {
      paywallDismissal.set({ dismissed: true });
      go(paths.today, 'fade');
    } else {
      go(paths.welcome, 'back');
    }
  };

  const onRestore = () =>
    restore.mutate(undefined, {
      onSuccess: (active) => {
        if (active) go(paths.today, 'fade');
        else toast.show({ message: 'We couldn’t find a subscription for this account' });
      },
    });

  return (
    <Screen className="pb-[calc(env(safe-area-inset-bottom)+58px)]">
      <ScreenHeader
        right={<GlassIconButton label="Close" icon={<CloseIcon />} onClick={close} />}
      />
      <Enter delay={0.15} className="mt-2">
        <Logo large />
      </Enter>
      <Enter
        as="h1"
        delay={0.3}
        className="mt-3.5 px-cta text-center text-display font-medium text-white [text-shadow:0_2px_14px_rgb(70_110_180/0.35)]"
      >
        Wake up to meaning
      </Enter>

      <Spacer max={46} min={20} />
      <Enter delay={0.45} className="px-screen">
        <GlassCard as="ul" aria-label="What you get" className="flex flex-col gap-3 px-4 py-[18px]">
          {PERKS.map((perk) => (
            <li key={perk} className="flex items-center gap-3 text-body text-ink">
              <CheckBadge size={26} />
              {perk}
            </li>
          ))}
        </GlassCard>
      </Enter>

      <Spacer max={32} min={16} />
      <Enter delay={0.6} className="px-screen">
        <PlanPicker
          plans={plans}
          value={plan}
          onChange={(next) => {
            setPlan(next);
            track('plan_selected', { plan: next });
          }}
        />
      </Enter>

      <Spacer fill min={24} />
      <Enter delay={0.8} className="flex flex-col gap-2.5 px-cta">
        <PrimaryButton loading={checkout.isPending} onClick={() => checkout.mutate(plan)}>
          {copy.cta}
        </PrimaryButton>
        {checkout.isError && (
          <p role="alert" className="text-center text-label text-destructive">
            Checkout didn’t open. Please try again.
          </p>
        )}
        <p className="text-center text-label text-ink-3">{copy.terms}</p>
        <div className="flex justify-center gap-[18px] text-label font-medium">
          <button
            type="button"
            onClick={onRestore}
            disabled={restore.isPending}
            className="text-ink underline underline-offset-2"
          >
            Restore
          </button>
          <Link to={paths.terms} className="text-ink underline underline-offset-2">
            Terms
          </Link>
          <Link to={paths.privacy} className="text-ink underline underline-offset-2">
            Privacy
          </Link>
        </div>
      </Enter>
    </Screen>
  );
}
