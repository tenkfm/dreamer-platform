import { useEffect } from 'react';
import { onboardingStore, GOAL_OPTIONS } from '@/features/onboarding';
import { paths } from '@/shared/config/paths';
import { track } from '@/shared/lib/analytics';
import { useTransitionNavigate } from '@/shared/lib/navigation';
import { RadioCards } from '@/shared/ui';
import { QuizFrame } from '@/widgets/quiz-frame';

/** 04 Quiz - Goal. */
export function QuizGoalPage() {
  const goal = onboardingStore.use((s) => s.goal);
  const go = useTransitionNavigate();
  useEffect(() => track('onboarding_step_viewed', { step: 'goal' }), []);

  return (
    <QuizFrame
      step={1}
      title="What brings you to Dreamer?"
      back={paths.onboardingUnderstand}
      onContinue={() => {
        track('quiz_answered', { question: 'goal', answer: goal });
        go(paths.quizLens, 'push');
      }}
    >
      <RadioCards
        label="What brings you to Dreamer?"
        options={GOAL_OPTIONS}
        value={goal}
        onChange={(value) => onboardingStore.set({ goal: value })}
        enterDelay={0.45}
      />
    </QuizFrame>
  );
}
