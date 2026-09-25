import { useState, type ReactNode } from 'react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { createGateways, GatewaysProvider, type Gateways } from '@/data';
import { ToastProvider } from '@/shared/ui';
import { createQueryClient } from './query-client';

/**
 * Composition root. Order matters: data before anything that reads a gateway,
 * the query cache around both. Tests pass their own gateways and client.
 */
export function AppProviders({
  children,
  gateways,
  queryClient,
}: {
  children: ReactNode;
  gateways?: Gateways;
  queryClient?: QueryClient;
}) {
  const [client] = useState(() => queryClient ?? createQueryClient());
  const [data] = useState(() => gateways ?? createGateways());
  return (
    <QueryClientProvider client={client}>
      <GatewaysProvider gateways={data}>
        <ToastProvider>{children}</ToastProvider>
      </GatewaysProvider>
    </QueryClientProvider>
  );
}
