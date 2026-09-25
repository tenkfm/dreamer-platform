import { cx } from '@/shared/lib/cx';
import { CheckBadge, GlassCard } from '@/shared/ui';
import { ANALYSIS_STEPS } from './model';

function StepMark({ state }: { state: 'done' | 'active' | 'pending' }) {
  if (state === 'done') return <CheckBadge size={26} pop />;
  if (state === 'active') {
    return (
      <span
        aria-hidden
        className="h-[26px] w-[26px] shrink-0 animate-spinner rounded-full border-[2.5px] border-wave/20 border-t-icon"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="h-[26px] w-[26px] shrink-0 rounded-full border-[1.5px] border-dashed border-line/40"
    />
  );
}

/** The four steps of "Reading your dream": done, working, waiting. */
export function AnalysisSteps({ step }: { step: number }) {
  return (
    <GlassCard as="ol" aria-live="polite" className="flex flex-col gap-4 p-5">
      {ANALYSIS_STEPS.map((label, i) => {
        const state = i < step ? 'done' : i === step ? 'active' : 'pending';
        return (
          <li key={label} className="flex items-center gap-3.5">
            <StepMark state={state} />
            <span
              className={cx(
                'text-body text-ink transition-opacity duration-500',
                state === 'pending' && 'opacity-50',
              )}
            >
              {label}
              <span className="sr-only">
                {state === 'done' ? ' - done' : state === 'active' ? ' - in progress' : ''}
              </span>
            </span>
          </li>
        );
      })}
    </GlassCard>
  );
}
