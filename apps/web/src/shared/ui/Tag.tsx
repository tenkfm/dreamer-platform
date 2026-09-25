import type { ReactNode } from 'react';
import { cx } from '@/shared/lib/cx';

/** Small coloured tag (emotions in lists and on the interpretation). */
export function Tag({
  children,
  color,
  size = 'md',
  className,
}: {
  children: ReactNode;
  /** CSS background colour, e.g. var(--emotion-anxiety). */
  color: string;
  /** sm: 22 high / 11 px (lists); md: 26 high / 12 px (interpretation header). */
  size?: 'sm' | 'md';
  className?: string;
}) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center rounded-full px-2.5 font-medium text-ink',
        size === 'sm' ? 'h-[22px] text-small' : 'h-[26px] text-label',
        className,
      )}
      style={{ background: color }}
    >
      {children}
    </span>
  );
}

/** Small glass capsule for labels floating over imagery ("AI dream image", "Recording 0:14"). */
export function GlassPill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cx('glass inline-flex items-center gap-2 rounded-full text-ink', className)}>
      {children}
    </span>
  );
}
