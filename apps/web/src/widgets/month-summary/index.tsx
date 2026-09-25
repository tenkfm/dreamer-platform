import type { MonthSummary } from '@dreamer/shared/web';
import { EMOTION_META } from '@/entities/emotion';
import { useMonthSummary } from '@/entities/insight';
import { GlassCard, Skeleton } from '@/shared/ui';

const RING_LENGTH = 302; // 2 * pi * 48, the ring's circumference in its 110 viewBox

/** Dreams caught this month out of the nights so far, filling from zero (docs/05 "ring"). */
function DreamRing({ summary }: { summary: MonthSummary }) {
  const ratio = Math.min(1, summary.dreamCount / summary.nightsSoFar);
  return (
    <span
      className="relative h-[58px] w-[58px] shrink-0"
      role="img"
      aria-label={`${summary.dreamCount} dreams this month`}
    >
      <svg width="58" height="58" viewBox="0 0 110 110" aria-hidden>
        <circle
          cx="55"
          cy="55"
          r="48"
          fill="none"
          stroke="rgb(255 255 255 / 0.8)"
          strokeWidth="8"
        />
        <circle
          cx="55"
          cy="55"
          r="48"
          fill="none"
          stroke="var(--icon-soft)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={RING_LENGTH * (1 - ratio)}
          transform="rotate(-90 55 55)"
          className="animate-ring"
        />
      </svg>
      <span
        aria-hidden
        className="absolute inset-0 flex flex-col items-center justify-center text-body-strong leading-4 text-ink"
      >
        {summary.dreamCount}
        <span className="text-small font-normal text-ink-3">dreams</span>
      </span>
    </span>
  );
}

/** "Your September": count, most frequent symbol and the emotion distribution. */
export function MonthSummaryCard() {
  const { data: summary } = useMonthSummary();
  if (!summary) return <Skeleton className="h-[170px]" radius={26} />;
  const shares = summary.emotions;
  return (
    <GlassCard
      as="section"
      radius={26}
      lift
      aria-label={`Your ${summary.monthName}`}
      className="flex flex-col gap-3 p-[18px]"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-heading text-ink">Your {summary.monthName}</h2>
          <p className="mt-0.5 text-secondary text-ink-3">
            {summary.topSymbol
              ? `Most frequent symbol: ${summary.topSymbol}`
              : 'Tell a dream to see your patterns'}
          </p>
        </div>
        <DreamRing summary={summary} />
      </div>
      {shares.length > 0 && (
        <>
          <div className="flex h-2.5 gap-[3px] overflow-hidden rounded-full" aria-hidden>
            {shares.map(({ emotion, share }) => (
              <span
                key={emotion}
                className="animate-grow"
                style={{ width: `${share * 100}%`, background: EMOTION_META[emotion].color }}
              />
            ))}
          </div>
          <ul className="flex flex-wrap gap-x-3 gap-y-1.5" aria-label="How your dreams felt">
            {shares.map(({ emotion, share }) => (
              <li key={emotion} className="inline-flex items-center gap-1.5 text-label text-ink-3">
                <span
                  aria-hidden
                  className="h-2 w-2 rounded-full"
                  style={{ background: EMOTION_META[emotion].color }}
                />
                {EMOTION_META[emotion].label}
                <span className="sr-only">{` ${Math.round(share * 100)}%`}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </GlassCard>
  );
}
