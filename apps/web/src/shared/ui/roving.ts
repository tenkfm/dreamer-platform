import { useRef, type KeyboardEvent } from 'react';

/**
 * Arrow-key navigation for a radio group (WAI-ARIA radio pattern): arrows move
 * the selection and the focus together, Home / End jump to the ends, only the
 * checked item is in the Tab order.
 */
export function useRovingRadio<T>(values: readonly T[], onChange: (value: T) => void) {
  const refs = useRef<Array<HTMLElement | null>>([]);

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const last = values.length - 1;
    const next =
      event.key === 'ArrowDown' || event.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
          ? index === 0
            ? last
            : index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    const value = values[next];
    if (value !== undefined) onChange(value);
    refs.current[next]?.focus();
  };

  const register = (index: number) => (el: HTMLElement | null) => {
    refs.current[index] = el;
  };

  return { onKeyDown, register };
}
