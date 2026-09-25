import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/** The value, once it has stopped changing for `delayMs`. */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export interface Debounced<A extends unknown[]> {
  call(...args: A): void;
  /** Runs a pending call now (e.g. when the field loses focus). */
  flush(): void;
  cancel(): void;
}

/**
 * A debounced callback that always calls the latest `fn` and flushes a pending
 * call on unmount, so the last keystrokes of an autosaved field are never lost.
 */
export function useDebouncedCallback<A extends unknown[]>(
  fn: (...args: A) => void,
  delayMs: number,
): Debounced<A> {
  const fnRef = useRef(fn);
  const timer = useRef<number | undefined>(undefined);
  const pending = useRef<A | null>(null);

  useEffect(() => {
    fnRef.current = fn;
  });

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const args = pending.current;
    pending.current = null;
    if (args) fnRef.current(...args);
  }, []);

  const cancel = useCallback(() => {
    window.clearTimeout(timer.current);
    pending.current = null;
  }, []);

  const call = useCallback(
    (...args: A) => {
      pending.current = args;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, delayMs);
    },
    [delayMs, flush],
  );

  useEffect(() => flush, [flush]);

  return useMemo(() => ({ call, flush, cancel }), [call, flush, cancel]);
}
