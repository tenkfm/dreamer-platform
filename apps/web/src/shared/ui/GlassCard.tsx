import type { HTMLAttributes } from 'react';
import { cx } from '@/shared/lib/cx';

type GlassCardProps = HTMLAttributes<HTMLElement> & {
  /** Corner radius in px: 24 by default, 26 for the big cards of Today and Interpretation. */
  radius?: number;
  as?: 'div' | 'section' | 'article' | 'ul' | 'ol';
  lift?: boolean;
};

/** Frosted glass surface: translucent white, blur, thin white border, soft blue shadow. */
export function GlassCard({
  radius = 24,
  as: Tag = 'div',
  lift,
  className,
  style,
  ...rest
}: GlassCardProps) {
  return (
    <Tag
      className={cx('glass', lift && 'lift', className)}
      style={{ borderRadius: radius, ...style }}
      {...rest}
    />
  );
}
