import { cx } from '@/shared/lib/cx';

/** Quiet glass placeholder while a query loads. */
export function Skeleton({ className, radius = 22 }: { className?: string; radius?: number }) {
  return (
    <div
      aria-hidden
      className={cx('glass-lite animate-pulse', className)}
      style={{ borderRadius: radius, animationDuration: '1.8s' }}
    />
  );
}
