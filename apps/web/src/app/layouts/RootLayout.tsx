import { Outlet, ScrollRestoration, useMatches } from 'react-router-dom';
import { SkyBackground } from '@/shared/ui';

/** What a route asks of the root layout. */
export interface RouteHandle {
  /** The sky behind the page; `none` for pages with their own hero image. */
  sky: 'top' | 'full' | 'none';
  /** Full sky: where the fade starts, as a share of the height. */
  fade?: number;
}

function useRouteHandle(): RouteHandle {
  const matches = useMatches();
  for (let i = matches.length - 1; i >= 0; i--) {
    const handle = matches[i]?.handle as RouteHandle | undefined;
    if (handle?.sky) return handle;
  }
  return { sky: 'full' };
}

/**
 * The one sky of the app. It sits here, above every page, so moving between
 * pages with the same sky never re-mounts it or restarts its slow drift.
 */
export function RootLayout() {
  const { sky, fade } = useRouteHandle();
  return (
    <>
      {sky !== 'none' && <SkyBackground key={sky} variant={sky} fadeFrom={fade} />}
      <Outlet />
      <ScrollRestoration />
    </>
  );
}
