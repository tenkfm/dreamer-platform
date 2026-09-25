import { useMutation } from '@tanstack/react-query';
import type { Goal, Lens } from '@dreamer/shared/web';
import { useUpdateProfile } from '@/entities/user';
import { createPersistedStore } from '@/shared/lib/persisted-store';
import { HeartIcon, MoonIcon, SparkleIcon, StairsIcon, type RadioCardOption } from '@/shared/ui';

/**
 * Quiz answers, kept in local storage until the account exists and saved to
 * the profile right after sign-up (docs/01, Funnel). Defaults are the design's
 * pre-selected options.
 */
export const onboardingStore = createPersistedStore<{ goal: Goal; lens: Lens }>(
  'dreamer.onboarding.v1',
  {
    goal: 'UNDERSTAND',
    lens: 'PSYCHOLOGY',
  },
);

export const GOAL_OPTIONS: RadioCardOption<Goal>[] = [
  { value: 'UNDERSTAND', title: 'Understand my dreams', icon: <SparkleIcon size={20} /> },
  { value: 'RECURRING', title: 'A dream keeps coming back', icon: <StairsIcon size={20} /> },
  { value: 'SOMEONE', title: 'Someone keeps appearing', icon: <HeartIcon size={20} /> },
  { value: 'REMEMBER', title: 'Remember my dreams better', icon: <MoonIcon size={20} /> },
];

/** Moves the quiz answers onto the new profile. */
export function useSaveOnboardingAnswers() {
  const update = useUpdateProfile();
  return useMutation({
    mutationFn: async () => {
      const { goal, lens } = onboardingStore.get();
      await update.mutateAsync({ goal, preferredLens: lens });
    },
  });
}
