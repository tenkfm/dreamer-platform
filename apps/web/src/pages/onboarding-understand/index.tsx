import { useEffect } from 'react';
import { paths } from '@/shared/config/paths';
import { track } from '@/shared/lib/analytics';
import { Enter, GlassPill, StarIcon } from '@/shared/ui';
import { OnboardingSlide } from '@/widgets/onboarding-slide';

/** Three dream images fanned out, each floating at its own rhythm. */
function DreamStack() {
  return (
    <Enter delay={0.5} className="relative h-[250px] w-[200px]">
      <div aria-hidden>
        <img
          src="/images/dream-2.webp"
          alt=""
          className="absolute left-[-40px] top-10 h-40 w-[130px] -rotate-[8deg] rounded-option object-cover shadow-stack"
          style={{ animation: 'floaty 6s ease-in-out infinite' }}
        />
        <img
          src="/images/dream-4.webp"
          alt=""
          className="absolute right-[-40px] top-[30px] h-40 w-[130px] rotate-[8deg] rounded-option object-cover shadow-stack"
          style={{ animation: 'floaty 5.4s ease-in-out .6s infinite' }}
        />
        <img
          src="/images/dream-1.webp"
          alt=""
          className="absolute left-[30px] top-0 h-[180px] w-[140px] rounded-card object-cover shadow-stack-lg"
          style={{ animation: 'floaty 5s ease-in-out .3s infinite' }}
        />
      </div>
      <GlassPill className="absolute left-1/2 top-[196px] h-[30px] -translate-x-1/2 whitespace-nowrap px-3 text-label font-medium">
        <StarIcon size={14} className="shrink-0 text-peach" />
        Stairs · Roots · A voice
      </GlassPill>
    </Enter>
  );
}

/** 03 Onboarding - Understand. */
export function OnboardingUnderstandPage() {
  useEffect(() => track('onboarding_step_viewed', { step: 'understand' }), []);
  return (
    <OnboardingSlide
      index={2}
      heroGap={105}
      titleGap={75}
      hero={<DreamStack />}
      title="Understand it. Then see it."
      body="A personal interpretation, the symbols behind it and an image of your dream."
      cta="Get started"
      next={paths.quizGoal}
    />
  );
}
