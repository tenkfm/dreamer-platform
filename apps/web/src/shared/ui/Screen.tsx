import type { ReactNode } from 'react';
import { cx } from '@/shared/lib/cx';
import { Enter } from './Enter';

/**
 * A full-height screen in the app column (max 440 px, centered over the sky on
 * wide windows). Starts at the header line - safe area + 20 px, 64 px on the
 * design canvas - and grows with its content, so short phones scroll instead of clipping.
 */
export function Screen({
  children,
  className,
  as: Tag = 'main',
}: {
  children: ReactNode;
  className?: string;
  as?: 'main' | 'div';
}) {
  return (
    <Tag
      className={cx(
        'relative mx-auto flex min-h-[100dvh] w-full max-w-app flex-col pt-screen-top',
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** Header row: 46 px slots left and right, the middle for a logo, title or progress. */
export function ScreenHeader({
  left,
  center,
  right,
  className,
  delay = 0.1,
}: {
  left?: ReactNode;
  center?: ReactNode;
  right?: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <Enter
      delay={delay}
      className={cx(
        'grid h-[46px] shrink-0 grid-cols-[46px_1fr_46px] items-center gap-4 px-screen',
        className,
      )}
    >
      <div className="flex justify-start">{left}</div>
      <div className="flex min-w-0 justify-center">{center}</div>
      <div className="flex justify-end">{right}</div>
    </Enter>
  );
}

/** Screen title set in white over the sky (Journal, Library, Settings). */
export function SkyTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="truncate text-center text-title text-white [text-shadow:0_2px_14px_rgb(70_110_180/0.35)]">
      {children}
    </h1>
  );
}

/** Section title with an optional trailing link or note ("Dreamed about today" ... "See all"). */
export function SectionHeader({
  title,
  trailing,
  as: Tag = 'h2',
  className,
}: {
  title: string;
  trailing?: ReactNode;
  as?: 'h2' | 'h3';
  className?: string;
}) {
  return (
    <div className={cx('flex items-baseline justify-between gap-3', className)}>
      <Tag className="text-heading text-ink">{title}</Tag>
      {trailing}
    </div>
  );
}
