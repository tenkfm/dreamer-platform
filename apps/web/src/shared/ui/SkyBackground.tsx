import type { CSSProperties } from 'react';

export type SkyVariant = 'top' | 'full';

/* A named view-transition group: the sky stays put while pages cross-fade above it. */
const skyTransition = { viewTransitionName: 'sky' } as CSSProperties;

/**
 * Fixed sky layer behind the page (docs/02 section 6). It lives in the root
 * layout, not in pages, so it does not re-mount - and restart its drift - when
 * the route changes. On wide screens it covers the whole window while the app
 * column sits on top of it.
 */
export function SkyBackground({
  variant,
  fadeFrom = 0.557,
}: {
  variant: SkyVariant;
  /** Full sky only: where the fade into the background starts, as a share of the height (470 / 844 by default). */
  fadeFrom?: number;
}) {
  if (variant === 'top') {
    return (
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 bg-bg"
        style={skyTransition}
      >
        {/* The image itself fades out at its bottom edge: stretched over a wide window it
            would otherwise end in a visible line where the phone design never shows one. */}
        <div className="absolute inset-x-0 top-0 h-[300px] overflow-hidden [mask-image:linear-gradient(180deg,#000_55%,transparent_100%)]">
          <img
            src="/images/sky-top.webp"
            alt=""
            fetchPriority="high"
            className="block h-full w-full animate-sky-top object-cover"
          />
        </div>
        <div className="absolute inset-x-0 top-[150px] h-[230px] bg-[linear-gradient(180deg,rgb(238_244_251/0)_0%,rgb(241_244_248/0.6)_45%,var(--bg)_100%)]" />
      </div>
    );
  }
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-bg"
      style={skyTransition}
    >
      <img
        src="/images/sky-tall.webp"
        alt=""
        fetchPriority="high"
        className="block h-full w-full animate-sky-full object-cover"
      />
      <div
        className="absolute inset-x-0 bottom-0 bg-[linear-gradient(180deg,rgb(238_244_251/0)_0%,rgb(241_245_250/0.75)_35%,var(--bg)_70%)]"
        style={{ top: `${fadeFrom * 100}%` }}
      />
    </div>
  );
}
