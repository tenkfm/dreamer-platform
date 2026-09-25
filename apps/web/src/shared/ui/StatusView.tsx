import type { ReactNode } from 'react';
import { Enter } from './Enter';
import { Orb } from './Orb';

/**
 * Centered orb + message, for moments between screens (signing in, activating
 * the subscription) and for dead ends (expired link, page not found).
 */
export function StatusView({
  glyph,
  title,
  description,
  actions,
  spinning = false,
}: {
  glyph: ReactNode;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  /** Slowly rotates the glyph while something is in progress. */
  spinning?: boolean;
}) {
  return (
    <main className="relative mx-auto flex min-h-[100dvh] w-full max-w-app flex-col items-center px-cta pb-screen-bottom pt-screen-top">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <Enter delay={0.15}>
          <Orb
            frame={170}
            orb={98}
            glyph={<span className={spinning ? 'flex animate-spin-slow' : 'flex'}>{glyph}</span>}
          />
        </Enter>
        <Enter delay={0.35} className="mt-10">
          <h1 className="text-display text-ink">{title}</h1>
          {description && <div className="mt-2.5 text-body-relaxed text-ink-2">{description}</div>}
        </Enter>
      </div>
      {actions && (
        <Enter delay={0.6} className="flex w-full flex-col gap-2">
          {actions}
        </Enter>
      )}
    </main>
  );
}
