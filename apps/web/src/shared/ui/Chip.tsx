import { cx } from '@/shared/lib/cx';
import { useRovingRadio } from './roving';

/** Multi-select toggle chip (emotions on the Details sheet). Selected = the chip's own colour. */
export function Chip({
  label,
  on,
  color,
  onToggle,
}: {
  label: string;
  on: boolean;
  /** CSS colour when selected, e.g. var(--emotion-calm). */
  color: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className="press h-[38px] rounded-full border px-4 text-link font-medium text-ink transition-colors duration-300"
      style={
        on
          ? { background: color, borderColor: color }
          : { background: 'rgb(255 255 255 / 0.6)', borderColor: 'rgb(var(--line) / 0.25)' }
      }
    >
      {label}
    </button>
  );
}

export type FilterOption<T extends string> = { value: T; label: string };

/** Horizontal single-select chips (Library categories): white when selected, glass otherwise. */
export function FilterChips<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: readonly FilterOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  className?: string;
}) {
  const { onKeyDown, register } = useRovingRadio(
    options.map((o) => o.value),
    onChange,
  );
  const focusable = value ?? options[0]?.value;
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx('noscroll flex gap-2 overflow-x-auto', className)}
    >
      {options.map((option, i) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            ref={register(i)}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={option.value === focusable ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, i)}
            className={cx(
              'press h-[34px] shrink-0 rounded-full px-3.5 text-secondary font-medium text-ink transition-[background-color,box-shadow] duration-300',
              on ? 'border border-white bg-white shadow-pill' : 'glass',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
