import { useEffect } from 'react';
import { paths } from '@/shared/config/paths';
import { track } from '@/shared/lib/analytics';
import { useTypewriter } from '@/shared/lib/use-typewriter';
import { Enter, MicIcon, Orb } from '@/shared/ui';
import { OnboardingSlide } from '@/widgets/onboarding-slide';

const QUOTE = '“I was back in my grandmother’s house, and the hallway kept getting longer…”';

/** The quote types itself in (~40 ms per character) once the bubble has risen. */
function TypingQuote() {
  const { typed } = useTypewriter(QUOTE, { intervalMs: 40, delayMs: 1500 });
  return (
    <Enter delay={1.1} className="glass mx-9 rounded-option px-4 py-3.5 text-body text-ink">
      {/* The full quote reserves the bubble's height, so it does not grow line by line. */}
      <p className="grid" aria-label={QUOTE}>
        <span aria-hidden className="invisible col-start-1 row-start-1">
          {QUOTE}
          <span className="inline-block w-[4px]" />
        </span>
        <span aria-hidden className="col-start-1 row-start-1">
          {typed}
          <span className="ml-0.5 inline-block h-4 w-0.5 animate-caret bg-icon align-[-2px]" />
        </span>
      </p>
    </Enter>
  );
}

/** 02 Onboarding - Record. */
export function OnboardingRecordPage() {
  useEffect(() => track('onboarding_step_viewed', { step: 'record' }), []);
  return (
    <OnboardingSlide
      index={1}
      heroGap={120}
      titleGap={28}
      hero={
        <>
          <Enter delay={0.5}>
            <Orb frame={170} orb={98} glyph={<MicIcon size={40} />} />
          </Enter>
          <div className="mt-10 self-stretch">
            <TypingQuote />
          </div>
        </>
      }
      title="Catch it before it fades"
      body="Say your dream out loud in 10 seconds. We write it down while you are still half asleep."
      cta="Continue"
      next={paths.onboardingUnderstand}
    />
  );
}
