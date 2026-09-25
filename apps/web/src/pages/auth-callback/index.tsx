import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCompleteSignIn } from '@/features/auth';
import { useSaveOnboardingAnswers } from '@/features/onboarding';
import { paths } from '@/shared/config/paths';
import { PrimaryButton, SparkleIcon, StatusView } from '@/shared/ui';

/** Landing of a magic link or of Google: finish the sign-in, then Today or the paywall. */
export function AuthCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const saveAnswers = useSaveOnboardingAnswers();
  const complete = useCompleteSignIn({ onNewAccount: () => saveAnswers.mutateAsync() });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    complete.mutate(params, { onSuccess: (next) => navigate(next, { replace: true }) });
  }, [complete, params, navigate]);

  if (complete.isError) {
    return (
      <StatusView
        glyph={<SparkleIcon size={40} />}
        title="This link has expired"
        description="Sign-in links work once and only for a short while. Ask for a new one and open it on this device."
        actions={<PrimaryButton to={paths.account('signin')}>Send a new link</PrimaryButton>}
      />
    );
  }
  return <StatusView spinning glyph={<SparkleIcon size={40} />} title="Signing you in…" />;
}
