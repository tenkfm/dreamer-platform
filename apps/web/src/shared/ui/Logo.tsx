import { cx } from '@/shared/lib/cx';

/** "Dreamer" in Cormorant SemiBold Italic, white over the sky with a soft blue glow. */
export function Logo({ large = false, className }: { large?: boolean; className?: string }) {
  return (
    <div
      className={cx(
        'select-none text-center font-logo font-semibold italic text-white [text-shadow:0_2px_14px_rgb(70_110_180/0.35)]',
        large ? 'text-logo-lg' : 'text-logo',
        className,
      )}
    >
      Dreamer
    </div>
  );
}
