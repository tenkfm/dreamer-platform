import { useEffect, useState } from 'react';
import { useReducedMotion } from './use-reduced-motion';

interface TypewriterOptions {
  /** Characters added per tick. */
  step?: number;
  intervalMs?: number;
  /** Wait before the first character. */
  delayMs?: number;
  enabled?: boolean;
}

/**
 * Types `text` in character by character (onboarding quote, demo transcript).
 * With reduced motion the whole text shows at once.
 */
export function useTypewriter(
  text: string,
  { step = 1, intervalMs = 40, delayMs = 0, enabled = true }: TypewriterOptions = {},
): { typed: string; done: boolean } {
  const reduced = useReducedMotion();
  const instant = reduced || !enabled;
  const [count, setCount] = useState(0);
  const [typing, setTyping] = useState(text);

  // A new text starts from the first character (adjusted during render).
  if (typing !== text) {
    setTyping(text);
    setCount(0);
  }

  useEffect(() => {
    if (instant) return;
    let interval: number | undefined;
    const start = window.setTimeout(() => {
      interval = window.setInterval(() => {
        setCount((n) => {
          const next = Math.min(text.length, n + step);
          if (next >= text.length) window.clearInterval(interval);
          return next;
        });
      }, intervalMs);
    }, delayMs);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(interval);
    };
  }, [text, step, intervalMs, delayMs, instant]);

  const shown = instant ? text.length : count;
  return { typed: text.slice(0, shown), done: shown >= text.length };
}
