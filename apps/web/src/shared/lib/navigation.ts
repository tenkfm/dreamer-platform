import { useCallback } from 'react';
import { useNavigate, type NavigateOptions, type To } from 'react-router-dom';

export type NavDirection = 'push' | 'back' | 'fade';

/**
 * Marks the direction of the next page transition; motion.css picks the
 * matching View Transition (slide in from the right, from the left, or a fade).
 */
export function setNavDirection(direction: NavDirection): void {
  document.documentElement.dataset.nav = direction;
}

/**
 * `navigate` wrapped in a View Transition (docs/05). Browsers without the API
 * simply navigate; reduced motion is handled in CSS.
 */
export function useTransitionNavigate() {
  const navigate = useNavigate();
  return useCallback(
    (to: To | number, direction: NavDirection = 'fade', options?: NavigateOptions) => {
      setNavDirection(direction);
      if (typeof to === 'number') {
        const go = () => navigate(to);
        if (document.startViewTransition) document.startViewTransition(go);
        else go();
        return;
      }
      void navigate(to, { ...options, viewTransition: true });
    },
    [navigate],
  );
}

/** A same-app path ("/checkout/success") rather than an external URL (Stripe). */
export function isInternalUrl(url: string): boolean {
  return url.startsWith('/') && !url.startsWith('//');
}
