import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { paths } from '@/shared/config/paths';
import {
  Enter,
  Logo,
  PageDots,
  PrimaryButton,
  Screen,
  ScreenHeader,
  Spacer,
  TextLinkButton,
} from '@/shared/ui';

/**
 * Layout of the three onboarding pages (01-03): logo (+ Skip), a hero, the
 * title and body, page dots and the CTA pinned to the bottom. The sky lives in
 * the root layout, so only this content changes between steps.
 */
export function OnboardingSlide({
  index,
  hero,
  heroGap,
  titleGap,
  title,
  body,
  cta,
  next,
  welcome = false,
}: {
  index: number;
  hero: ReactNode;
  /** Design gap above the hero, px. */
  heroGap: number;
  /** Design gap between the hero and the title, px (the title sits at y 540 on every step). */
  titleGap: number;
  title: ReactNode;
  body: string;
  cta: string;
  next: string;
  /** Welcome shows the big logo and tagline instead of the logo + Skip header. */
  welcome?: boolean;
}) {
  return (
    <Screen className="pb-screen-bottom">
      {welcome ? (
        <div className="mt-12 flex flex-col items-center">
          <Enter delay={0.2}>
            <Logo large />
          </Enter>
          <Enter delay={0.35}>
            <p className="sky-text mt-1 text-label tracking-tagline">YOUR DREAM JOURNAL</p>
          </Enter>
        </div>
      ) : (
        <ScreenHeader
          center={<Logo />}
          right={
            <Link
              to={paths.quizGoal}
              viewTransition
              className="sky-text flex h-11 items-center px-1 text-secondary font-medium"
            >
              Skip
            </Link>
          }
        />
      )}

      <Spacer max={heroGap} />
      <div className="flex flex-col items-center">{hero}</div>
      <Spacer max={titleGap} />

      <Enter delay={0.75} className="px-8 text-center">
        <h1 className="text-display text-ink">{title}</h1>
        <p className="mt-2.5 text-body-relaxed text-ink-2">{body}</p>
      </Enter>
      <Spacer fill min={28} />
      <Enter delay={0.9} className="mb-7">
        <PageDots index={index} />
      </Enter>
      <Enter delay={1} className="flex flex-col gap-2 px-cta">
        <PrimaryButton to={next} linkProps={{ viewTransition: true }}>
          {cta}
        </PrimaryButton>
        <TextLinkButton to={paths.account('signin')}>I already have an account</TextLinkButton>
      </Enter>
    </Screen>
  );
}
