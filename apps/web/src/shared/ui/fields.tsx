import { forwardRef, useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cx } from '@/shared/lib/cx';
import { SearchIcon } from './icons';

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  /** Visible label; pass `hideLabel` to keep it for screen readers only. */
  label: string;
  hideLabel?: boolean;
  error?: string | null;
};

/** Glass capsule input, 56 high (email on the Account screen). */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, hideLabel, error, className, id, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  return (
    <div className={cx('flex flex-col gap-2', className)}>
      <label htmlFor={inputId} className={hideLabel ? 'sr-only' : 'text-body-strong text-ink'}>
        {label}
      </label>
      <div className="glass glass-field flex h-14 items-center rounded-full bg-white/60 px-5">
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="h-full w-full min-w-0 bg-transparent text-body text-ink outline-none"
          {...rest}
        />
      </div>
      {error && (
        <p id={errorId} role="alert" className="px-5 text-label text-destructive">
          {error}
        </p>
      )}
    </div>
  );
});

/** Glass search capsule, 50 high, with the magnifier (Library, Journal search). */
export function SearchField({
  label,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label
      className={cx(
        'glass glass-field flex h-[50px] items-center gap-2.5 rounded-full bg-white/60 px-[18px] text-icon',
        className,
      )}
    >
      <SearchIcon size={20} />
      <input
        type="search"
        aria-label={label}
        className="h-full min-w-0 flex-1 bg-transparent text-body text-ink outline-none [&::-webkit-search-cancel-button]:hidden"
        {...rest}
      />
    </label>
  );
}

/** Glass multi-line field, radius 20 ("Your thoughts"). */
export const TextArea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function TextArea({ className, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      className={cx(
        'glass glass-field w-full resize-none rounded-field px-4 py-3.5 text-body text-ink outline-none',
        className,
      )}
      {...rest}
    />
  );
});
