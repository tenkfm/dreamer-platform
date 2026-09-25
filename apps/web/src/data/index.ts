import { env, type DataSource } from '@/shared/config/env';
import { HttpClient } from '@/shared/api/http-client';
import { createHttpGateways } from './http';
import { applyMockSwitch, createMockGateways } from './mock';
import { MockStore } from './mock/store';
import type { Gateways } from './contracts';

export * from './contracts';
export { GatewaysProvider, useGateways } from './context';
/** Text the Record screen types in on mocks, where no speech-to-text runs. */
export { DEMO_TRANSCRIPT } from './mock/seed';

/**
 * Composition root of the data layer: picks the adapter once, at startup.
 * Nothing else in the app knows which one it got.
 */
export function createGateways(source: DataSource = env.dataSource): Gateways {
  if (source === 'http') return createHttpGateways(new HttpClient(env.apiBaseUrl));
  const store = new MockStore(true);
  applyMockSwitch(window.location.search, store);
  return createMockGateways({ store });
}
