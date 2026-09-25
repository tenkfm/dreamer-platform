import { cx } from '@/shared/lib/cx';
import { StarIcon } from './icons';

/** The peach four-point star, twinkling (insight and "For you" cards). */
export function Sparkle({
  size = 20,
  twinkle = true,
  className,
}: {
  size?: number;
  twinkle?: boolean;
  className?: string;
}) {
  return (
    <span aria-hidden className={cx('flex text-peach', twinkle && 'animate-twinkle', className)}>
      <StarIcon size={size} />
    </span>
  );
}
