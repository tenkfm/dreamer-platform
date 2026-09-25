import { useLocation } from 'react-router-dom';
import { env } from '@/shared/config/env';
import { paths } from '@/shared/config/paths';
import { useTransitionNavigate } from '@/shared/lib/navigation';
import {
  ChevronLeftIcon,
  Enter,
  GlassCard,
  GlassIconButton,
  Screen,
  ScreenHeader,
  SkyTitle,
} from '@/shared/ui';

/**
 * Terms of use and Privacy policy. The documents themselves are written with
 * legal counsel before launch; until then this page says so plainly.
 */
export function LegalPage() {
  const { pathname } = useLocation();
  const go = useTransitionNavigate();
  const title = pathname === paths.privacy ? 'Privacy policy' : 'Terms of use';
  return (
    <Screen className="pb-10">
      <ScreenHeader
        left={
          <GlassIconButton
            label="Back"
            icon={<ChevronLeftIcon />}
            onClick={() => (window.history.length > 1 ? go(-1, 'back') : go(paths.root, 'back'))}
          />
        }
        center={<SkyTitle>{title}</SkyTitle>}
      />
      <Enter delay={0.25} className="mt-[50px] px-screen">
        <GlassCard className="flex flex-col gap-3 p-[18px] text-body-long text-ink">
          <p>The full {title.toLowerCase()} of Dreamer will be published here before launch.</p>
          <p className="text-ink-2">
            Questions in the meantime? Write to{' '}
            <a className="underline underline-offset-2" href={`mailto:${env.supportEmail}`}>
              {env.supportEmail}
            </a>
            .
          </p>
        </GlassCard>
      </Enter>
    </Screen>
  );
}
