import { useParams } from 'react-router-dom';
import { AnalysisSteps, useAnalysisProgress } from '@/features/analysis';
import { paths } from '@/shared/config/paths';
import { useTransitionNavigate } from '@/shared/lib/navigation';
import {
  Enter,
  Orb,
  PrimaryButton,
  Screen,
  Spacer,
  SparkleIcon,
  StarIcon,
  TextLinkButton,
} from '@/shared/ui';

/** White sparkles twinkling around the orb (decoration, positions from the design). */
const TWINKLES = [
  { left: 70, top: 136, size: 16, period: 2.4, delay: 0 },
  { left: 300, top: 106, size: 12, period: 2.8, delay: 0.6 },
  { left: 110, top: 316, size: 12, period: 2.2, delay: 1.1 },
  { left: 280, top: 296, size: 18, period: 3, delay: 0.3 },
  { left: 60, top: 236, size: 10, period: 2.6, delay: 1.4 },
  { left: 330, top: 216, size: 14, period: 2.9, delay: 0.9 },
];

/** 10 Analysis - "Reading your dream" while the interpretation is written. */
export function AnalysisPage() {
  const { draftId = '' } = useParams();
  const progress = useAnalysisProgress(draftId);
  const go = useTransitionNavigate();

  return (
    <Screen className="pb-screen-bottom">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-screen-top h-[360px]">
        {TWINKLES.map((t) => (
          <span
            key={`${t.left}-${t.top}`}
            className="absolute text-white"
            style={{
              left: `${(t.left / 390) * 100}%`,
              top: t.top,
              animation: `twinkle ${t.period}s ease-in-out ${t.delay}s infinite`,
            }}
          >
            <StarIcon size={t.size} />
          </span>
        ))}
      </div>

      <Spacer max={86} min={24} />
      <Enter delay={0.2} className="flex justify-center">
        <Orb
          frame={190}
          orb={110}
          glyph={<SparkleIcon size={44} className="shrink-0 animate-spin-slow" />}
        />
      </Enter>
      <Enter as="h1" delay={0.4} className="mt-[60px] px-cta text-center text-title text-ink">
        {progress.failed ? 'We couldn’t read this dream' : 'Reading your dream'}
      </Enter>
      <Enter delay={0.55} className="mt-10 px-10">
        <AnalysisSteps step={progress.step} />
      </Enter>

      <Spacer fill min={24} />
      <div className="px-cta">
        {progress.ready && progress.dreamId ? (
          <div className="animate-enter-up">
            <PrimaryButton
              icon={<SparkleIcon size={20} strokeWidth={1.9} />}
              onClick={() => go(paths.dream(progress.dreamId ?? ''), 'push', { replace: true })}
            >
              See my interpretation
            </PrimaryButton>
          </div>
        ) : progress.failed ? (
          <div className="flex animate-enter-up flex-col gap-2">
            <PrimaryButton onClick={() => void progress.retry()}>Try again</PrimaryButton>
            <TextLinkButton to={paths.journal}>Go to my journal</TextLinkButton>
          </div>
        ) : (
          <div className="h-14" aria-hidden />
        )}
      </div>
    </Screen>
  );
}
