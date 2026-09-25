import type { ReactNode } from 'react';
import {
  ChevronLeftIcon,
  Enter,
  GlassIconButton,
  PrimaryButton,
  ProgressCapsule,
  Screen,
  ScreenHeader,
  Spacer,
} from '@/shared/ui';

/** Frame of the two quiz questions (04-05): back, progress, title, options, Continue at the bottom. */
export function QuizFrame({
  step,
  total = 2,
  title,
  back,
  onContinue,
  children,
}: {
  step: number;
  total?: number;
  title: string;
  back: string;
  onContinue: () => void;
  children: ReactNode;
}) {
  return (
    <Screen className="pb-screen-bottom">
      <ScreenHeader
        left={
          <GlassIconButton
            to={back}
            label="Back"
            icon={<ChevronLeftIcon />}
            linkProps={{ viewTransition: true }}
          />
        }
        center={
          <div className="w-full">
            <ProgressCapsule step={step} total={total} label="Quiz progress" />
          </div>
        }
      />
      <Spacer max={100} min={28} />
      <Enter as="h1" delay={0.3} className="px-cta text-center text-display text-ink">
        {title}
      </Enter>
      <div className="mt-[26px] px-screen">{children}</div>
      <Spacer fill min={28} />
      <Enter delay={0.9} className="px-cta">
        <PrimaryButton onClick={onContinue}>Continue</PrimaryButton>
      </Enter>
    </Screen>
  );
}
