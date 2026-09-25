import { useEffect } from 'react';
import { paths } from '@/shared/config/paths';
import { track } from '@/shared/lib/analytics';
import { Enter, MoonIcon, Orb } from '@/shared/ui';
import { OnboardingSlide } from '@/widgets/onboarding-slide';

/** 01 Welcome - first launch. */
export function WelcomePage() {
  useEffect(() => track('onboarding_step_viewed', { step: 'welcome' }), []);
  return (
    <OnboardingSlide
      welcome
      index={0}
      heroGap={78}
      titleGap={108}
      hero={
        <Enter delay={0.5}>
          <Orb frame={170} orb={98} glyph={<MoonIcon size={40} strokeWidth={1.9} />} />
        </Enter>
      }
      title={
        <>
          Your dreams are
          <br />
          talking to you
        </>
      }
      body="Tell a dream in 10 seconds after you wake up. Get a personal interpretation every morning."
      cta="Get started"
      next={paths.onboardingRecord}
    />
  );
}
