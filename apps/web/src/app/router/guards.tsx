import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSession } from '@/entities/session';
import { paywallDismissal } from '@/entities/subscription';
import { env } from '@/shared/config/env';
import { paths } from '@/shared/config/paths';
import { MoonIcon, PrimaryButton, Spinner, StatusView } from '@/shared/ui';
import { appAccess, entryPath, type AccessContext } from './rules';

/** Quiet placeholder while the session is being checked (no flash of the wrong screen). */
export function Splash() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center">
      <span className="animate-fade-in [animation-delay:400ms]">
        <Spinner size={28} label="Loading" />
      </span>
    </div>
  );
}

/** Reads the session and renders `children(context)` once it is known. */
function WithAccess({ children }: { children: (context: AccessContext) => ReactNode }) {
  const session = useSession();
  const dismissed = paywallDismissal.use((s) => s.dismissed);
  if (session.isPending) return <Splash />;
  if (session.isError) {
    // We could not find out - say that, rather than pretending the visitor is signed out.
    return (
      <StatusView
        glyph={<MoonIcon size={40} />}
        title="We couldn’t reach Dreamer"
        description="Your journal is fine - we just could not check your session. This is usually the connection."
        actions={<PrimaryButton onClick={() => void session.refetch()}>Try again</PrimaryButton>}
      />
    );
  }
  return (
    <>
      {children({
        session: session.data,
        paywallMode: env.paywallMode,
        paywallDismissed: dismissed,
      })}
    </>
  );
}

/** "/" - straight to where this visitor belongs. */
export function EntryRedirect() {
  return <WithAccess>{(context) => <Navigate to={entryPath(context)} replace />}</WithAccess>;
}

/** Signed in, any subscription state (paywall, checkout return). */
export function RequireAuth() {
  const location = useLocation();
  return (
    <WithAccess>
      {({ session }) =>
        session ? (
          <Outlet />
        ) : (
          <Navigate to={paths.account('signin')} replace state={{ from: location.pathname }} />
        )
      }
    </WithAccess>
  );
}

/** Signed in with access (or a dismissed soft paywall): the app itself. */
export function RequireAccess() {
  const location = useLocation();
  return (
    <WithAccess>
      {(context) => {
        const decision = appAccess(context);
        if (decision === 'allow') return <Outlet />;
        if (decision === 'paywall') return <Navigate to={paths.paywall} replace />;
        return (
          <Navigate to={paths.account('signin')} replace state={{ from: location.pathname }} />
        );
      }}
    </WithAccess>
  );
}

/** The account screen is for visitors; a signed-in user goes where they belong. */
export function RedirectIfSignedIn() {
  return (
    <WithAccess>
      {(context) => (context.session ? <Navigate to={entryPath(context)} replace /> : <Outlet />)}
    </WithAccess>
  );
}
