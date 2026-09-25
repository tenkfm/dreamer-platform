import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cx } from '@/shared/lib/cx';
import { ChevronRightIcon } from './icons';
import { Spinner } from './Spinner';
import { Toggle } from './Toggle';

/** Glass group of settings rows, divided by thin white lines. */
export function SettingsGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'glass overflow-hidden rounded-card [&>*+*]:border-t [&>*+*]:border-white/70',
        className,
      )}
    >
      {children}
    </div>
  );
}

const row = 'flex min-h-[54px] w-full items-center gap-3 px-4 text-left';

function RowContent({
  icon,
  title,
  value,
  busy,
}: {
  icon: ReactNode;
  title: string;
  value?: string;
  busy?: boolean;
}) {
  return (
    <>
      <span className="flex text-icon">{icon}</span>
      <span className="flex-1 text-body text-ink">{title}</span>
      {value && <span className="text-link text-ink-3">{value}</span>}
      {busy ? (
        <Spinner size={16} />
      ) : (
        <ChevronRightIcon size={18} className="shrink-0 text-ink-3" />
      )}
    </>
  );
}

type NavRowProps = {
  icon: ReactNode;
  title: string;
  /** Current value shown before the chevron ("7:30 AM"). */
  value?: string;
  busy?: boolean;
} & (
  | { onClick: () => void; to?: never; href?: never }
  | { to: string; onClick?: never; href?: never }
  | { href: string; onClick?: never; to?: never }
);

/** Row that opens something: a picker (button), a route (link) or an external page (anchor). */
export function SettingsNavRow({ icon, title, value, busy, ...target }: NavRowProps) {
  const content = <RowContent icon={icon} title={title} value={value} busy={busy} />;
  const className = cx(row, 'transition-colors hover:bg-white/30');
  if ('to' in target && target.to) {
    return (
      <Link to={target.to} className={className}>
        {content}
      </Link>
    );
  }
  if ('href' in target && target.href) {
    return (
      <a href={target.href} className={className} target="_blank" rel="noreferrer">
        {content}
      </a>
    );
  }
  return (
    <button type="button" onClick={target.onClick} disabled={busy} className={className}>
      {content}
    </button>
  );
}

/** Row with a switch. */
export function SettingsToggleRow({
  icon,
  title,
  checked,
  onChange,
  disabled,
}: {
  icon: ReactNode;
  title: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className={row}>
      <span className="flex text-icon">{icon}</span>
      <span className="flex-1 text-body text-ink">{title}</span>
      <Toggle label={title} checked={checked} onChange={onChange} disabled={disabled} />
    </div>
  );
}
