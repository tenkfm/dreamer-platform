import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { createMockGateways } from '@/data/mock';
import { MockStore, freshState, subscribed } from '@/data/mock/store';
import { AppProviders } from '../providers/AppProviders';
import { createQueryClient } from '../providers/query-client';
import { routes } from './routes';

function renderAt(path: string, state = freshState()) {
  const gateways = createMockGateways({
    persist: false,
    latencyMs: 0,
    store: new MockStore(false, state),
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <AppProviders gateways={gateways} queryClient={createQueryClient()}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return router;
}

describe('routing', () => {
  it('sends a new visitor from "/" to the welcome screen', async () => {
    const router = renderAt('/');
    expect(await screen.findByRole('heading', { name: /Your dreams are/ })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/welcome');
  });

  it('asks a signed-out visitor to sign in before opening the app', async () => {
    const router = renderAt('/journal');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?mode=signin');
  });

  it('holds a signed-in account without a subscription at the paywall', async () => {
    const router = renderAt('/today', { ...freshState(), signedIn: true });
    expect(await screen.findByRole('heading', { name: 'Wake up to meaning' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/paywall');
  });

  it('opens Today for a subscriber', async () => {
    renderAt('/', { ...freshState(), signedIn: true, subscription: subscribed('YEARLY') });
    expect(
      await screen.findByRole('heading', { name: /Good (morning|afternoon|evening), Anna/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  });
});
