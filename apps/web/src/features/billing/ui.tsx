import type { Plan, PlanId } from '@dreamer/shared/web';
import { planCopy } from '@/entities/subscription';
import { RadioCards, type RadioCardOption } from '@/shared/ui';

/** Yearly / Weekly plan cards with the radio in front and the price at the end. */
export function PlanPicker({
  plans,
  value,
  onChange,
}: {
  plans: readonly Plan[];
  value: PlanId;
  onChange: (plan: PlanId) => void;
}) {
  const options: RadioCardOption<PlanId>[] = plans.map((plan) => {
    const copy = planCopy(plan);
    return {
      value: plan.id,
      title: plan.title,
      description: copy.subtitle,
      badge: copy.badge ? (
        <span className="inline-flex h-5 items-center rounded-full bg-peach px-2 text-small font-medium text-ink">
          {copy.badge}
        </span>
      ) : undefined,
      trailing: <span className="text-body-strong text-ink">{copy.price}</span>,
    };
  });
  return (
    <RadioCards label="Plan" options={options} value={value} onChange={onChange} radioAt="start" />
  );
}
