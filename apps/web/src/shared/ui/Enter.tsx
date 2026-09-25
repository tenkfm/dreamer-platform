import type { CSSProperties, ElementType, ReactNode } from 'react';
import { cx } from '@/shared/lib/cx';

type EnterProps = {
  /** Seconds before the block rises in (docs/05 lists the typical delays). */
  delay?: number;
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
};

/** Staggered "enter up" entrance. Reduced motion is handled in motion.css. */
export function Enter({ delay = 0, as: Tag = 'div', className, style, children }: EnterProps) {
  return (
    <Tag className={cx('e', className)} style={{ animationDelay: `${delay}s`, ...style }}>
      {children}
    </Tag>
  );
}
