import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { ENDPOINTS, REQUEST_SCHEMAS, SCHEMAS } from './endpoints';
import { buildOpenApi } from './openapi';

describe('API contract', () => {
  it('openapi.yaml at the repo root matches the code (run `pnpm contract`)', () => {
    const committed = parse(readFileSync(resolve(__dirname, '../../../../openapi.yaml'), 'utf8'));
    expect(committed).toEqual(JSON.parse(JSON.stringify(buildOpenApi())));
  });

  it('has unique operation ids and one operation per method and path', () => {
    const ids = ENDPOINTS.map((e) => e.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const keys = ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('declares every path parameter', () => {
    for (const endpoint of ENDPOINTS) {
      const inPath = [...endpoint.path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      expect(Object.keys(endpoint.params?.shape ?? {}), endpoint.path).toEqual(inPath);
    }
  });

  it('every example is valid against its schema', () => {
    for (const endpoint of ENDPOINTS) {
      if (endpoint.body && endpoint.bodyExample !== undefined) {
        const result = SCHEMAS[endpoint.body].safeParse(endpoint.bodyExample);
        expect(
          result.success,
          `${endpoint.operationId} body: ${JSON.stringify(result.error?.issues)}`,
        ).toBe(true);
      }
      for (const [status, spec] of Object.entries(endpoint.responses)) {
        if (!spec.schema || spec.example === undefined) continue;
        const result = SCHEMAS[spec.schema].safeParse(spec.example);
        expect(
          result.success,
          `${endpoint.operationId} ${status}: ${JSON.stringify(result.error?.issues)}`,
        ).toBe(true);
      }
    }
  });

  it('lets a response gain fields without breaking a generated client', () => {
    const doc = JSON.stringify(buildOpenApi().components.schemas.DreamDetail);
    expect(doc).not.toContain('"additionalProperties":false');
  });

  it('marks request bodies as request schemas', () => {
    for (const endpoint of ENDPOINTS) {
      if (endpoint.body) expect(REQUEST_SCHEMAS.has(endpoint.body), endpoint.body).toBe(true);
    }
  });
});
