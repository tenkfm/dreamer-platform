import type { DreamSummary } from '@dreamer/shared/web';
import { Link } from 'react-router-dom';
import { EmotionTag } from '@/entities/emotion';
import { cx } from '@/shared/lib/cx';
import { formatRelativeDay } from '@/shared/lib/format';
import { setNavDirection } from '@/shared/lib/navigation';
import { ChevronRightIcon, Spinner } from '@/shared/ui';
import { DREAM_IMAGE_PLACEHOLDER, dreamPath } from './lib';

/** Glass row of the journal: thumbnail, title, day and main emotion. */
export function DreamRow({
  dream,
  delay,
  now,
}: {
  dream: DreamSummary;
  delay?: number;
  now?: Date;
}) {
  const [emotion] = dream.emotions;
  const analyzing = dream.status === 'ANALYZING';
  return (
    <Link
      to={dreamPath(dream)}
      viewTransition
      onClick={() => setNavDirection('push')}
      className={cx(
        'glass press lift flex items-center gap-3 rounded-option py-2 pl-2 pr-3',
        delay !== undefined && 'e',
      )}
      style={delay !== undefined ? { animationDelay: `${delay}s` } : undefined}
    >
      <img
        src={dream.imageUrl ?? DREAM_IMAGE_PLACEHOLDER}
        alt=""
        loading="lazy"
        className="h-14 w-14 shrink-0 rounded-tile object-cover"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="truncate text-body-strong text-ink">{dream.title}</span>
        <span className="flex items-center gap-2">
          <span className="text-label text-ink-3">
            {analyzing ? 'Reading your dream…' : formatRelativeDay(new Date(dream.createdAt), now)}
          </span>
          {analyzing ? <Spinner size={14} /> : emotion && <EmotionTag emotion={emotion} />}
        </span>
      </span>
      <ChevronRightIcon size={18} className="shrink-0 text-ink-3" />
    </Link>
  );
}
