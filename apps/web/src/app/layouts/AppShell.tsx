import { Outlet } from 'react-router-dom';
import { AppTabBar } from '@/widgets/app-tab-bar';

/** Tab pages (Today, Journal, Library) under the floating tab bar. */
export function AppShell() {
  return (
    <>
      <Outlet />
      <AppTabBar />
    </>
  );
}
