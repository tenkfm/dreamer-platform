import type { ReactNode } from 'react';
import { cx } from '@/shared/lib/cx';
import { useRovingRadio } from './roving';

export type RadioCardOption<T extends string> = {
  value: T;
  title: string;
  description?: string;
  /** 38 px icon circle before the text (Quiz 1). */
  icon?: ReactNode;
  /** Next to the title (the "7 days free" badge on the paywall). */
  badge?: ReactNode;
  /** Right side, before the radio (the plan price). */
  trailing?: ReactNode;
};

type RadioCardsProps<T extends string> = {
  /** Accessible name of the group. */
  label: string;
  options: readonly RadioCardOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Where the radio circle sits: after the text (quiz) or before it (paywall plans). */
  radioAt?: 'start' | 'end';
  /** Stagger the cards in with enter-up, starting at this delay (seconds). */
  enterDelay?: number;
  className?: string;
};

function Radio({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className="h-[22px] w-[22px] shrink-0 rounded-full transition-[border] duration-300"
      style={{ border: on ? '7px solid var(--cta)' : '1.5px solid rgb(var(--line) / 0.45)' }}
    />
  );
}

/** Single-select list of glass option cards (Quiz 1-2, paywall plans, lens picker). */
export function RadioCards<T extends string>({
  label,
  options,
  value,
  onChange,
  radioAt = 'end',
  enterDelay,
  className,
}: RadioCardsProps<T>) {
  const { onKeyDown, register } = useRovingRadio(
    options.map((o) => o.value),
    onChange,
  );
  return (
    <div role="radiogroup" aria-label={label} className={cx('flex flex-col gap-2.5', className)}>
      {options.map((option, i) => {
        const on = option.value === value;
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
              'press flex w-full items-center gap-3.5 rounded-option px-4 py-3.5 text-left transition-[background-color,border-color,box-shadow] duration-300',
              on ? 'glass-selected' : 'glass-option',
              enterDelay !== undefined && 'e',
            )}
            style={
              enterDelay !== undefined ? { animationDelay: `${enterDelay + i * 0.1}s` } : undefined
            }
          >
            {radioAt === 'start' && <Radio on={on} />}
            {option.icon && (
              <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-white/60 text-icon">
                {option.icon}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 text-body-strong text-ink">
                {option.title}
                {option.badge}
              </span>
              {option.description && (
                <span className="mt-0.5 block text-secondary text-ink-3">{option.description}</span>
              )}
            </span>
            {option.trailing}
            {radioAt === 'end' && <Radio on={on} />}
          </button>
        );
      })}
    </div>
  );
}
