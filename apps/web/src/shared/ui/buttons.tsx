import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { cx } from '@/shared/lib/cx';
import { Spinner } from './Spinner';

/*
  Buttons render a router <Link> when given `to`, and a <button> otherwise, so
  navigation stays a real link (open in new tab, correct semantics) while the
  look is shared.
*/

type ButtonBase = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & {
  type?: 'button' | 'submit';
  icon?: ReactNode;
  loading?: boolean;
  /** Render as a router link to this path instead of a button. */
  to?: string;
  /** Link options (view transition, state) when `to` is set. */
  linkProps?: Omit<LinkProps, 'to'>;
};

function renderButton(
  base: string,
  {
    icon,
    loading,
    to,
    linkProps,
    className,
    children,
    type = 'button',
    disabled,
    ...rest
  }: ButtonBase,
  spinnerTone: 'light' | 'dark',
) {
  const content = loading ? (
    <Spinner tone={spinnerTone} />
  ) : (
    <>
      {icon}
      {children}
    </>
  );
  if (to) {
    return (
      <Link to={to} className={cx(base, className)} aria-label={rest['aria-label']} {...linkProps}>
        {content}
      </Link>
    );
  }
  return (
    <button
      type={type}
      className={cx(base, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {content}
    </button>
  );
}

const primary =
  'press flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-cta px-6 text-button text-white shadow-cta disabled:cursor-default disabled:opacity-70';

/** Navy capsule CTA, 56 high, optional leading icon, spinner while loading. */
export function PrimaryButton(props: ButtonBase) {
  return renderButton(primary, props, 'light');
}

const secondary =
  'glass press flex h-14 w-full items-center justify-center gap-2.5 rounded-full px-6 text-button text-ink disabled:opacity-70';

/** Glass capsule, 56 high - the quieter alternative next to a PrimaryButton ("Continue with Google"). */
export function SecondaryButton(props: ButtonBase) {
  return renderButton(secondary, props, 'dark');
}

const textLink =
  'flex h-10 w-full items-center justify-center rounded-full text-link text-ink transition-colors hover:text-ink-3 disabled:opacity-60';

/** 40 high text button ("I already have an account", "Skip"). */
export function TextLinkButton(props: ButtonBase) {
  return renderButton(textLink, props, 'dark');
}

const pill =
  'press inline-flex h-[30px] shrink-0 items-center rounded-full bg-white px-3.5 text-label font-medium text-ink shadow-pill';

/** Small white capsule ("See the pattern", "Make this my main lens"). */
export function PillButton(props: ButtonBase) {
  return renderButton(pill, props, 'dark');
}

type IconButtonProps = Omit<ButtonBase, 'icon' | 'children'> & {
  /** Accessible name - required, the button has no text. */
  label: string;
  icon: ReactNode;
  /** 46 in headers, 56 in the Record bottom bar. */
  size?: 46 | 56;
};

/** Round glass icon button. */
export function GlassIconButton({ label, icon, size = 46, className, ...rest }: IconButtonProps) {
  const base = cx(
    'glass press flex shrink-0 items-center justify-center rounded-full text-icon',
    size === 56 ? 'h-14 w-14' : 'h-[46px] w-[46px]',
  );
  return renderButton(base, { ...rest, className, 'aria-label': label, children: icon }, 'dark');
}
