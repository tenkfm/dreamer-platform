import type { ReactNode } from 'react';
import { cx } from '@/shared/lib/cx';

type OrbProps = {
  glyph: ReactNode;
  /** Outer frame / orb diameter: Home 150/92, onboarding 170/98, Analysis 190/110, Record 210/122. */
  frame?: number;
  orb?: number;
  /** Faster, stronger breathing while recording. */
  fast?: boolean;
  /** Makes the orb a button. */
  onClick?: () => void;
  label?: string;
  className?: string;
};

/**
 * The white orb with two breathing rings - the app's central gesture. Rings
 * breathe on `breathe2` / `breathe` (inner +.5 s), the orb floats (docs/05).
 */
export function Orb({
  glyph,
  frame = 150,
  orb = 92,
  fast = false,
  onClick,
  label,
  className,
}: OrbProps) {
  const period = fast ? 1.9 : 4.4;
  const inset = (frame - orb) / 2;
  const face = (
    <span className="orb flex h-full w-full items-center justify-center rounded-full text-icon-soft">
      {glyph}
    </span>
  );
  return (
    <div className={cx('relative shrink-0', className)} style={{ width: frame, height: frame }}>
      <span
        aria-hidden
        className="absolute inset-0 rounded-full border border-white/75 bg-white/[0.12]"
        style={{ animation: `breathe2 ${period}s ease-in-out infinite` }}
      />
      <span
        aria-hidden
        className="absolute rounded-full border border-white/90 bg-white/20"
        style={{ inset: frame * 0.1, animation: `breathe ${period}s ease-in-out .5s infinite` }}
      />
      <span className="absolute animate-floaty" style={{ inset }}>
        {onClick ? (
          <button
            type="button"
            onClick={onClick}
            aria-label={label}
            className="press block h-full w-full rounded-full"
          >
            {face}
          </button>
        ) : (
          <span aria-hidden className="block h-full w-full">
            {face}
          </span>
        )}
      </span>
    </div>
  );
}
