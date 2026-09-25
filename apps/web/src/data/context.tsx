import { createContext, useContext, type ReactNode } from 'react';
import type { Gateways } from './contracts';

const GatewaysContext = createContext<Gateways | null>(null);

/** Injects the gateway implementation. Tests pass their own. */
export function GatewaysProvider({
  gateways,
  children,
}: {
  gateways: Gateways;
  children: ReactNode;
}) {
  return <GatewaysContext.Provider value={gateways}>{children}</GatewaysContext.Provider>;
}

/** Components and hooks ask for capabilities (`useGateways().dreams`), never for a transport. */
// eslint-disable-next-line react-refresh/only-export-components
export function useGateways(): Gateways {
  const gateways = useContext(GatewaysContext);
  if (!gateways) throw new Error('useGateways must be used inside <GatewaysProvider>');
  return gateways;
}
