import { useEffect } from 'react';
import { useSession } from '@/entities/session';
import { LENS_OPTIONS } from '@/entities/lens';
import { onboardingStore, useSaveOnboardingAnswers } from '@/features/onboarding';
import { paths } from '@/shared/config/paths';
import { track } from '@/shared/lib/analytics';
import { useTransitionNavigate } from '@/shared/lib/navigation';
import { RadioCards } from '@/shared/ui';
import { QuizFrame } from '@/widgets/quiz-frame';

/** 05 Quiz - Lens. The chosen lens becomes the main interpretation. */
export function QuizLensPage() {
  const lens = onboardingStore.use((s) => s.lens);
  const go = useTransitionNavigate();
  const { data: session } = useSession();
  const save = useSaveOnboardingAnswers();
  useEffect(() => track('onboarding_step_viewed', { step: 'lens' }), []);

  const onContinue = async () => {
    track('quiz_answered', { question: 'lens', answer: lens });
    if (session) {
      // Already signed in (came back to redo the quiz): save and carry on.
      await save.mutateAsync().catch(() => undefined);
      go(paths.root, 'push');
    } else {
      go(paths.account('signup'), 'push');
    }
  };

  return (
    <QuizFrame
      step={2}
      title="Which lens feels closer to you?"
      back={paths.quizGoal}
      onContinue={() => void onContinue()}
    >
      <RadioCards
        label="Which lens feels closer to you?"
        options={LENS_OPTIONS}
        value={lens}
        onChange={(value) => onboardingStore.set({ lens: value })}
        enterDelay={0.45}
      />
    </QuizFrame>
  );
}
