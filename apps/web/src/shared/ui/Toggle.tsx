/** iOS-style switch, 50 x 30, knob with a little overshoot (docs/05). */
export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  /** Accessible name (usually the row title). */
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors duration-300 disabled:opacity-60"
      style={{ background: checked ? 'var(--cta)' : 'rgb(var(--line) / 0.3)' }}
    >
      <span
        aria-hidden
        className="absolute left-[3px] top-[3px] h-6 w-6 rounded-full bg-white shadow-knob transition-transform duration-[350ms] ease-bounce"
        style={{ transform: `translateX(${checked ? 20 : 0}px)` }}
      />
    </button>
  );
}
