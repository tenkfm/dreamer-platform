import { useMorningInsight } from '@/entities/insight';
import { paths } from '@/shared/config/paths';
import { GlassCard, PillButton, Sparkle } from '@/shared/ui';

/**
 * "Your morning insight" on Today. The text keeps its own column next to the
 * pill (fix vs the design render, where the text ran under the pill). Hidden
 * when there is no pattern worth pointing out yet.
 */
export function InsightCard() {
  const { data: insight } = useMorningInsight();
  if (!insight) return null;
  return (
    <GlassCard
      as="section"
      radius={26}
      lift
      aria-label="Your morning insight"
      className="relative grid grid-cols-[1fr_auto] items-end gap-x-3 py-4 pl-[42px] pr-3"
    >
      <Sparkle className="absolute left-[13px] top-[15px]" />
      <div className="min-w-0">
        <span className="block text-overline uppercase text-overline">Your morning insight</span>
        <p className="mt-2 text-body text-ink">{insight.text}</p>
      </div>
      <PillButton to={paths.journal} linkProps={{ viewTransition: true }}>
        See the pattern
      </PillButton>
    </GlassCard>
  );
}
