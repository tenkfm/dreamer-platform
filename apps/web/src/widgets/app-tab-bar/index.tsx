import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { paths } from '@/shared/config/paths';
import { cx } from '@/shared/lib/cx';
import { setNavDirection } from '@/shared/lib/navigation';
import { HomeIcon, JournalIcon, LibraryIcon } from '@/shared/ui';

const TABS = [
  { to: paths.today, label: 'Today', Icon: HomeIcon },
  { to: paths.journal, label: 'Journal', Icon: JournalIcon },
  { to: paths.library, label: 'Library', Icon: LibraryIcon },
] as const;

/** The tab bar slides up once per visit, not on every tab change (docs/05). */
let hasEntered = false;

/**
 * Floating glass tab bar: 62 high, 26 from the sides, 24 + safe area from the
 * bottom. The white pill slides to the active tab.
 */
export function AppTabBar() {
  const { pathname } = useLocation();
  const active = Math.max(
    0,
    TABS.findIndex((tab) => pathname.startsWith(tab.to)),
  );
  const [animateIn] = useState(() => !hasEntered);
  useEffect(() => {
    hasEntered = true;
  }, []);
  const n = TABS.length;
  const slot = `((100% - 12px - ${(n - 1) * 4}px) / ${n})`;

  return (
    <nav
      aria-label="Main"
      className={cx(
        'glass-tabbar fixed left-1/2 z-20 flex h-[62px] w-[calc(min(100vw,var(--app-max-width))-52px)] -translate-x-1/2 gap-1 rounded-sheet p-1.5',
        animateIn && 'opacity-0 [animation:slideUp_.9s_var(--ease-soft)_1.1s_forwards]',
      )}
      style={{ bottom: 'calc(24px + env(safe-area-inset-bottom))' }}
    >
      <span
        aria-hidden
        className="absolute bottom-1.5 top-1.5 rounded-[26px] bg-white/95 shadow-tab transition-[left] duration-[450ms] ease-soft"
        style={{ width: `calc${slot}`, left: `calc(6px + ${active} * (${slot} + 4px))` }}
      />
      {TABS.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          viewTransition
          onClick={() => setNavDirection('fade')}
          className={({ isActive }) =>
            cx(
              'press relative z-[1] flex flex-1 flex-col items-center justify-center gap-0.5 rounded-[26px] text-small font-medium transition-colors duration-300',
              isActive ? 'text-ink' : 'text-tab-inactive',
            )
          }
        >
          {({ isActive }) => (
            <>
              <Icon
                size={24}
                strokeWidth={isActive ? 1.9 : 1.7}
                className={cx('shrink-0', isActive && 'text-accent')}
              />
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
