import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ENDPOINTS } from '../src/contract/endpoints';
import { createTestApp } from './app';
import { mountedRoutes } from './routes';

/** Browser pages for universal links - not part of the API contract. */
const NOT_API = new Set([
  'get /.well-known/apple-app-site-association',
  'get /auth/verify',
  // The share page of a web interpretation and its preview image (dreamerapp.io/d/{id}).
  'get /v1/web/share/{id}',
  'get /v1/web/share/{id}/card.png',
]);

describe('routes vs openapi.yaml', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it('describes every mounted route in the contract, with the same access rule', () => {
    const contract = new Map(ENDPOINTS.map((e) => [`${e.method} ${e.path}`, e]));
    for (const route of mountedRoutes(app)) {
      const key = `${route.method} ${route.path}`;
      // Browser pages, and the development-only media route (not mounted in production).
      if (NOT_API.has(key) || route.path.startsWith('/v1/dev/')) continue;
      const endpoint = contract.get(key);
      expect(
        endpoint,
        `${key} is mounted but missing from src/contract/endpoints.ts`,
      ).toBeDefined();
      const publicInContract = endpoint?.auth !== 'bearer';
      expect(
        publicInContract,
        `${key}: public in code = ${route.isPublic}, in the contract = ${publicInContract}`,
      ).toBe(route.isPublic);
    }
  });
});
