import { cx } from '@/shared/lib/cx';
import { useRovingRadio } from './roving';

export type SegmentOption<T extends string> = { value: T; label: string };

/** Capsule segmented control with a white pill sliding to the selection (radio group semantics). */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { onKeyDown, register } = useRovingRadio(
    options.map((o) => o.value),
    onChange,
  );
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const n = options.length;
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="relative grid rounded-full bg-line/10 p-1"
      style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden
        className="absolute bottom-1 top-1 rounded-full bg-white shadow-pill transition-[left] duration-[450ms] ease-soft"
        style={{
          width: `calc((100% - 8px) / ${n})`,
          left: `calc(4px + ${index} * (100% - 8px) / ${n})`,
        }}
      />
      {options.map((option, i) => {
        const on = i === index;
        return (
          <button
            key={option.value}
            ref={register(i)}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, i)}
            className={cx(
              'relative z-[1] h-9 rounded-full text-link font-medium transition-colors duration-300',
              on ? 'text-ink' : 'text-segment-inactive',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
