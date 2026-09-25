import { useSearchParams } from 'react-router-dom';
import { AccountForm } from '@/features/auth';
import { paths } from '@/shared/config/paths';
import { useTransitionNavigate } from '@/shared/lib/navigation';
import { ChevronLeftIcon, GlassIconButton, Logo, Screen, ScreenHeader } from '@/shared/ui';

/** Account step: sign up after the quiz, or sign in (`?mode=signin`). */
export function AccountPage() {
  const [params] = useSearchParams();
  const mode = params.get('mode') === 'signin' ? 'signin' : 'signup';
  const go = useTransitionNavigate();
  const back = () => {
    if (window.history.length > 1) go(-1, 'back');
    else go(mode === 'signup' ? paths.quizLens : paths.welcome, 'back');
  };

  return (
    <Screen className="pb-screen-bottom">
      <ScreenHeader
        left={<GlassIconButton label="Back" icon={<ChevronLeftIcon />} onClick={back} />}
        center={<Logo />}
      />
      <div className="flex flex-1 flex-col px-cta">
        <AccountForm key={mode} mode={mode} />
      </div>
    </Screen>
  );
}
