import type { Emotion } from '@dreamer/shared/web';
import { Tag } from '@/shared/ui';
import { EMOTION_META } from './model';

export function EmotionTag({ emotion, size = 'sm' }: { emotion: Emotion; size?: 'sm' | 'md' }) {
  const meta = EMOTION_META[emotion];
  return (
    <Tag color={meta.color} size={size}>
      {meta.label}
    </Tag>
  );
}
