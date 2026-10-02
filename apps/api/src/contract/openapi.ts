import { API_ERROR_STATUS, type ApiErrorCode } from '@dreamer/shared';
import { z } from 'zod';
import { CONTRACT_VERSION } from './contract-version';
import { ENDPOINTS, ENUM_SCHEMAS, REQUEST_SCHEMAS, SCHEMAS, type Endpoint } from './endpoints';
import { examples } from './examples';

type JsonSchema = Record<string, unknown>;

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

/**
 * zod -> JSON Schema 2020-12 (what OpenAPI 3.1 speaks). Request bodies are
 * converted as input (a field with a default is optional to send), responses
 * as output (it is always there). Named schemas become components and refer
 * to each other by $ref, so the Swift generator gets real types, not inline blobs.
 */
function componentSchemas(): Record<string, JsonSchema> {
  const convert = (io: 'input' | 'output', names: string[]) => {
    const registry = z.registry<{ id: string }>();
    // Enums in both passes, so requests and responses both refer to them.
    for (const [name, schema] of Object.entries(ENUM_SCHEMAS)) registry.add(schema, { id: name });
    for (const name of names) registry.add(SCHEMAS[name as keyof typeof SCHEMAS], { id: name });
    const { schemas } = z.toJSONSchema(registry, {
      target: 'draft-2020-12',
      io,
      unrepresentable: 'any',
      uri: (id) => `#/components/schemas/${id}`,
    }) as { schemas: Record<string, JsonSchema> };
    return schemas;
  };
  const names = Object.keys(SCHEMAS);
  const requests = convert(
    'input',
    names.filter((n) => REQUEST_SCHEMAS.has(n as keyof typeof SCHEMAS)),
  );
  const responses = convert(
    'output',
    names.filter((n) => !REQUEST_SCHEMAS.has(n as keyof typeof SCHEMAS)),
  );
  // A response may gain fields in a minor version (docs/api.md, Versioning): a
  // client generated from this file must not refuse one it does not know yet.
  for (const schema of Object.values(responses)) openForAdditions(schema);
  const all = { ...responses, ...requests };
  for (const schema of Object.values(all)) tidy(schema);
  return Object.fromEntries(
    Object.keys(all)
      .sort()
      .map((k) => [k, all[k] as JsonSchema]),
  );
}

/**
 * Drops `additionalProperties: false` (zod's default for an object's output)
 * all the way down. With it, swift-openapi-generator rejects every response
 * that carries a field added after the client was generated - a new optional
 * field would break the shipped app.
 */
export function openForAdditions(schema: unknown): void {
  if (Array.isArray(schema)) {
    for (const item of schema) openForAdditions(item);
    return;
  }
  if (!schema || typeof schema !== 'object') return;
  const node = schema as Record<string, unknown>;
  if (node.additionalProperties === false) delete node.additionalProperties;
  for (const value of Object.values(node)) openForAdditions(value);
}

function inline(schema: z.ZodType, io: 'input' | 'output' = 'input'): JsonSchema {
  const json = z.toJSONSchema(schema, {
    target: 'draft-2020-12',
    io,
    unrepresentable: 'any',
  }) as JsonSchema;
  return tidy(json);
}

const FORMATS_WITH_PATTERN = new Set(['uuid', 'date-time', 'date', 'email']);

/**
 * Removes generator noise: `$schema`/`$id` markers, and the long regexes zod
 * adds next to a `format` that already says the same (uuid, date-time).
 */
function tidy(node: JsonSchema): JsonSchema {
  delete node.$schema;
  delete node.$id;
  if (typeof node.format === 'string' && FORMATS_WITH_PATTERN.has(node.format)) delete node.pattern;
  for (const value of Object.values(node)) {
    if (Array.isArray(value))
      value.forEach((item) => item && typeof item === 'object' && tidy(item as JsonSchema));
    else if (value && typeof value === 'object') tidy(value as JsonSchema);
  }
  return node;
}

function parameters(endpoint: Endpoint) {
  const list: unknown[] = [];
  const add = (where: 'path' | 'query', object: z.ZodObject | undefined) => {
    if (!object) return;
    const json = inline(object) as { properties?: Record<string, JsonSchema>; required?: string[] };
    for (const [name, schema] of Object.entries(json.properties ?? {})) {
      const { description, ...rest } = schema as JsonSchema & { description?: string };
      list.push({
        name,
        in: where,
        required: where === 'path' || (json.required ?? []).includes(name),
        ...(description ? { description } : {}),
        schema: rest,
      });
    }
  };
  add('path', endpoint.params);
  add('query', endpoint.query);
  if (endpoint.attested) {
    list.push(
      {
        name: 'X-App-Attest-Key-Id',
        in: 'header',
        required: false,
        description: 'The App Attest key registered with POST /v1/attest/keys.',
        schema: { type: 'string' },
      },
      {
        name: 'X-App-Attest-Assertion',
        in: 'header',
        required: false,
        description:
          'base64 of generateAssertion(keyId, SHA256("<METHOD> <path with query>\\n" + the exact body bytes)) (BE-10.3). Checked and logged now; once enforced, missing or invalid -> 403 ATTESTATION_REQUIRED.',
        schema: { type: 'string' },
      },
    );
  }
  return list;
}

/** Errors any endpoint of this kind can answer with. */
function commonErrors(endpoint: Endpoint): ApiErrorCode[] {
  const codes: ApiErrorCode[] = ['INTERNAL_ERROR'];
  if (endpoint.body || endpoint.query || endpoint.params) codes.push('VALIDATION_FAILED');
  if (endpoint.auth === 'bearer') codes.push('AUTH_REQUIRED', 'AUTH_INVALID_TOKEN');
  if (endpoint.auth !== 'public' || endpoint.path.startsWith('/v1/auth'))
    codes.push('RATE_LIMITED');
  return codes;
}

function responses(endpoint: Endpoint) {
  const out: Record<string, unknown> = {};
  for (const [status, spec] of Object.entries(endpoint.responses)) {
    if (!spec.schema && !spec.contentType) {
      out[status] = { description: spec.description };
      continue;
    }
    const contentType = spec.contentType ?? 'application/json';
    out[status] = {
      description: spec.description,
      content: {
        [contentType]: {
          ...(spec.schema ? { schema: ref(spec.schema) } : { schema: { type: 'string' } }),
          ...(spec.example !== undefined ? { example: spec.example } : {}),
        },
      },
    };
  }
  // Errors grouped by status, every code that can come with that status listed.
  const byStatus = new Map<number, ApiErrorCode[]>();
  for (const code of new Set([...commonErrors(endpoint), ...(endpoint.errors ?? [])])) {
    const status = API_ERROR_STATUS[code];
    byStatus.set(status, [...(byStatus.get(status) ?? []), code]);
  }
  for (const [status, codes] of [...byStatus].sort(([a], [b]) => a - b)) {
    out[String(status)] ??= {
      description: `Error: ${codes.join(', ')}`,
      content: {
        'application/json': {
          schema: ref('ApiError'),
          example: { error: { code: codes[0], message: 'See the code' } },
        },
      },
    };
  }
  return out;
}

function security(endpoint: Endpoint) {
  switch (endpoint.auth) {
    case 'bearer':
      return [{ bearer: [] }];
    case 'revenuecat':
      return [{ revenuecatWebhook: [] }];
    case 'kie':
      return [{ kieCallback: [] }];
    case 'webProxy':
      return [{ webProxy: [] }];
    default:
      return [];
  }
}

const TAG_DESCRIPTIONS: Record<string, string> = {
  System: 'Liveness for probes and the deploy script',
  Auth: 'Sign in with Apple, Google or an email link; JWT access (15 min) + rotating refresh (365 days from the last use)',
  Profile: 'Quiz answers, lens, reminders; account deletion and data export',
  Dreams: 'Telling a dream, its interpretation, the journal',
  Audio: 'Voice-over of the interpretation (ElevenLabs through the API)',
  Recordings: 'Server-side speech-to-text fallback',
  Insights: 'Patterns for Home and Journal',
  Library: 'The dream-symbol library',
  Web: 'The free dream interpreter of dreamerapp.io - called by the site, not by the app',
  Subscription: 'Premium status',
  Devices: 'APNs tokens',
  Webhooks: 'Called by RevenueCat and kie.ai, not by the app',
};

/** The whole OpenAPI 3.1 document. Deterministic: same code, same bytes. */
export function buildOpenApi() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const endpoint of ENDPOINTS) {
    const operation: Record<string, unknown> = {
      operationId: endpoint.operationId,
      tags: [endpoint.tag],
      summary: endpoint.summary,
      ...(endpoint.description ? { description: endpoint.description } : {}),
      security: security(endpoint),
    };
    const params = parameters(endpoint);
    if (params.length) operation.parameters = params;
    if (endpoint.body) {
      operation.requestBody = {
        required: true,
        content: {
          'application/json': {
            schema: ref(endpoint.body),
            ...(endpoint.bodyExample !== undefined ? { example: endpoint.bodyExample } : {}),
          },
        },
      };
    }
    operation.responses = responses(endpoint);
    (paths[endpoint.path] ??= {})[endpoint.method] = operation;
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'Dreamer API',
      version: CONTRACT_VERSION,
      description: [
        'API of the Dreamer iOS app (phase 1, app2app). Generated from the zod schemas in packages/shared - do not edit by hand; run `pnpm contract`.',
        '',
        'Errors always have the shape `{ "error": { "code", "message", "details" } }`; branch on `code`.',
        '`RATE_LIMITED` (429) comes with a `Retry-After` header and `RateLimitDetails`; a daily AI limit (N interpretations a day) names the `limit` and its `resetAt`.',
        'Breaking changes go to `/v2` only. `info.version` is the contract version (semver): minor for additions, patch for descriptions.',
        'The guide - auth, pagination, the event stream, idempotency, limits, webhooks: docs/api.md.',
      ].join('\n'),
    },
    servers: [
      {
        // api.dreamerapp.io (production) or staging-api.dreamerapp.io.
        url: 'https://{host}',
        description: 'Production or staging',
        variables: {
          host: {
            default: 'api.dreamerapp.io',
            enum: ['api.dreamerapp.io', 'staging-api.dreamerapp.io'],
            description: 'Production or staging',
          },
        },
      },
      { url: 'http://localhost:3100', description: 'Local API (pnpm dev:api)' },
      {
        url: 'http://localhost:4010',
        description: 'Mock server on these examples (pnpm mock:api)',
      },
    ],
    tags: [...new Set(ENDPOINTS.map((e) => e.tag))].map((name) => ({
      name,
      description: TAG_DESCRIPTIONS[name] ?? name,
    })),
    paths,
    components: {
      securitySchemes: {
        bearer: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Access token, 15 minutes',
        },
        revenuecatWebhook: {
          type: 'apiKey',
          in: 'header',
          name: 'Authorization',
          description: 'The value configured in RevenueCat for the webhook',
        },
        webProxy: {
          type: 'apiKey',
          in: 'header',
          name: 'x-web-proxy-key',
          description:
            "WEB_PROXY_KEY - added by the site's proxy; browsers never call these directly",
        },
        kieCallback: {
          type: 'apiKey',
          in: 'query',
          name: 'secret',
          description: 'KIE_CALLBACK_SECRET',
        },
      },
      schemas: componentSchemas(),
    },
  };
}

/** Example payloads checked against their schemas by the contract test. */
export { examples };
