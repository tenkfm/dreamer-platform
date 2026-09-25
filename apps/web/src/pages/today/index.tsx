import { greeting, useProfile } from '@/entities/user';
import { paths } from '@/shared/config/paths';
import { setNavDirection, useTransitionNavigate } from '@/shared/lib/navigation';
import {
  Enter,
  GlassIconButton,
  Logo,
  MicIcon,
  MoonIcon,
  Orb,
  Screen,
  ScreenHeader,
  SettingsIcon,
  useToast,
} from '@/shared/ui';
import { InsightCard } from '@/widgets/insight-card';
import { PopularSymbols } from '@/widgets/popular-symbols';
import { WeekCard } from '@/widgets/week-card';

/** 07 Home - the Today tab. */
export function TodayPage() {
  const { data: profile } = useProfile();
  const go = useTransitionNavigate();
  const toast = useToast();

  return (
    <Screen className="pb-tabbar">
      <ScreenHeader
        left={
          <GlassIconButton
            to={paths.settings}
            label="Settings"
            icon={<SettingsIcon />}
            linkProps={{ viewTransition: true, onClick: () => setNavDirection('push') }}
          />
        }
        center={<Logo />}
        right={
          <GlassIconButton
            label="Switch to night mode"
            icon={<MoonIcon />}
            onClick={() => toast.show({ message: 'Night mode is coming soon' })}
          />
        }
      />

      <Enter delay={0.25} className="mt-1.5 flex justify-center">
        <Orb
          frame={150}
          orb={92}
          glyph={<MicIcon size={38} strokeWidth={2} />}
          label="Record last night’s dream"
          onClick={() => go(paths.record, 'fade')}
        />
      </Enter>

      <Enter delay={0.4} className="mt-1.5 px-screen text-center">
        <h1 className="text-title text-ink">{greeting(new Date(), profile?.name)}</h1>
        <p className="mt-1 text-body text-ink-2">Tap to tell last night’s dream</p>
      </Enter>

      <div className="mt-[23px] flex flex-col gap-[17px] px-screen">
        <Enter delay={0.55}>
          <WeekCard />
        </Enter>
        <Enter delay={0.7}>
          <InsightCard />
        </Enter>
      </div>

      <div className="mt-[23px]">
        <PopularSymbols />
      </div>
    </Screen>
  );
}
