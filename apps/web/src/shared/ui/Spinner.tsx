import { cx } from '@/shared/lib/cx';

/** Spinning ring. `tone="light"` for use on the navy CTA. */
export function Spinner({
  size = 20,
  tone = 'dark',
  label,
  className,
}: {
  size?: number;
  tone?: 'dark' | 'light';
  /** Announced to screen readers; omit when the surrounding control already says it. */
  label?: string;
  className?: string;
}) {
  return (
    <span
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cx(
        'inline-block shrink-0 animate-spinner rounded-full border-2',
        tone === 'light' ? 'border-white/40 border-t-white' : 'border-wave/20 border-t-icon',
        className,
      )}
      style={{ width: size, height: size }}
    />
  );
}
