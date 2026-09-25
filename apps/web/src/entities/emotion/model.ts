import { EMOTIONS, type Emotion } from '@dreamer/shared/web';

/** Label and colour token of every emotion (chips, tags, the month distribution). */
export const EMOTION_META: Record<Emotion, { label: string; color: string }> = {
  FEAR: { label: 'Fear', color: 'var(--emotion-fear)' },
  JOY: { label: 'Joy', color: 'var(--emotion-joy)' },
  ANXIETY: { label: 'Anxiety', color: 'var(--emotion-anxiety)' },
  CALM: { label: 'Calm', color: 'var(--emotion-calm)' },
  CONFUSION: { label: 'Confusion', color: 'var(--emotion-confusion)' },
};

/** Chip order of the Details sheet. */
export const EMOTION_ORDER = EMOTIONS;
