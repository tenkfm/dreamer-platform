import { cx } from '@/shared/lib/cx';
import { CheckIcon } from './icons';

/** White circle with a check - paywall perks, analysis steps, week strip. */
export function CheckBadge({
  size = 26,
  pop = false,
  delay = 0,
  className,
}: {
  size?: number;
  /** Pops in (docs/05 "pop"), after `delay` seconds. */
  pop?: boolean;
  delay?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cx(
        'flex shrink-0 items-center justify-center rounded-full bg-white text-icon shadow-badge',
        pop && 'animate-pop',
        className,
      )}
      style={{ width: size, height: size, animationDelay: pop ? `${delay}s` : undefined }}
    >
      <CheckIcon size={Math.round(size * 0.55)} strokeWidth={size > 30 ? 2 : 2.3} />
    </span>
  );
}
