import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * BE-11.2: one person's whole journey against a running stack - the API and
 * the worker as separate processes, Postgres, Redis:
 *
 *   sign in -> quiz -> subscription -> tell a dream -> Analysis -> interpretation
 *   -> image -> voice-over -> journal and search -> insights -> share card
 *   -> export -> delete the account
 *
 * Local (providers on their mocks, email to apps/api/.outbox, the webhook
 * secret from .env): pnpm --filter @dreamer/api e2e:journey
 * CI passes E2E_OUTBOX and E2E_REVENUECAT_WEBHOOK_AUTH explicitly.
 *
 * Staging smoke (real providers, run by hand): a test account's session
 * instead of the email link, and premium already on it:
 *   E2E_BASE_URL=https://staging-api.dreamerapp.io E2E_SESSION_FILE=<file> pnpm ... e2e:journey
 * The file holds { "refreshToken": ... } (the answer of /v1/auth/email/verify
 * will do); refresh tokens rotate on use, so the new one is written back and
 * the file keeps working run after run. E2E_REFRESH_TOKEN works for one run.
 * The account is deleted at the end only with E2E_DELETE_ACCOUNT=true.
 */

/**
 * Responses are read loosely: the journey checks the flow, the contract tests
 * check the shapes.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = Record<string, any>;

const base = (process.env.E2E_BASE_URL ?? 'http://localhost:3100').replace(/\/$/, '');
const timeoutMs = Number(process.env.E2E_STEP_TIMEOUT_MS ?? 60_000);
const sessionFile = process.env.E2E_SESSION_FILE;
const refreshToken =
  process.env.E2E_REFRESH_TOKEN ??
  (sessionFile && existsSync(sessionFile)
    ? (JSON.parse(readFileSync(sessionFile, 'utf8')) as { refreshToken?: string }).refreshToken
    : undefined);
const smoke = !!refreshToken;
let access = '';

async function call(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(access ? { Authorization: `Bearer ${access}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const json = text
    ? (() => {
        try {
          return JSON.parse(text) as Json;
        } catch {
          return { raw: text };
        }
      })()
    : {};
  return { status: res.status, body: json as Json };
}

function expectStatus(res: { status: number; body: unknown }, ...ok: number[]) {
  if (!ok.includes(res.status))
    throw new Error(
      `HTTP ${res.status} (expected ${ok.join('/')}): ${JSON.stringify(res.body).slice(0, 300)}`,
    );
}

/** Polls until `done` answers true - the way the app waits on the worker. */
async function until<T>(
  what: string,
  poll: () => Promise<T>,
  done: (value: T) => boolean,
): Promise<T> {
  const started = Date.now();
  for (;;) {
    const value = await poll();
    if (done(value)) return value;
    if (Date.now() - started > timeoutMs)
      throw new Error(`${what}: not done after ${timeoutMs} ms`);
    await new Promise((r) => setTimeout(r, 500));
  }
}

const steps: Array<[string, () => Promise<void>]> = [];
const step = (name: string, fn: () => Promise<void>) => steps.push([name, fn]);
const state: Json = {};

step('health', async () => {
  expectStatus(await call('GET', '/health'), 200);
});

step('sign in', async () => {
  if (smoke) {
    const res = await call('POST', '/v1/auth/refresh', {
      refreshToken,
    });
    expectStatus(res, 200);
    access = res.body.accessToken;
    state.userId = res.body.user.id;
    // The old token is spent now; keep the session usable for the next run.
    if (sessionFile) writeFileSync(sessionFile, JSON.stringify(res.body), { mode: 0o600 });
    return;
  }
  const email = `e2e-${Date.now()}@example.com`;
  expectStatus(await call('POST', '/v1/auth/email/request', { email }), 202);
  const outbox = process.env.E2E_OUTBOX ?? '.outbox';
  const token = await until(
    'the sign-in email',
    async () => {
      // The outbox folder appears with the first email.
      if (!existsSync(outbox)) return undefined;
      const files = readdirSync(outbox)
        .map((f) => join(outbox, f))
        .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
      const mail = files
        .map((f) => readFileSync(f, 'utf8'))
        .find((html) => html.includes(email) || html.includes('token='));
      return mail ? /token=([\w-]+)/.exec(mail)?.[1] : undefined;
    },
    Boolean,
  );
  const res = await call('POST', '/v1/auth/email/verify', { token });
  expectStatus(res, 200);
  access = res.body.accessToken;
  state.userId = res.body.user.id;
  if (!res.body.user.isNew) throw new Error('Expected a new account');
});

step('quiz answers', async () => {
  const res = await call('PATCH', '/v1/me', {
    name: 'E2E',
    goal: 'understand',
    preferredLens: 'spiritual',
  });
  expectStatus(res, 200);
  if (res.body.preferredLens !== 'spiritual') throw new Error('The lens was not saved');
});

step('subscription', async () => {
  if (!smoke) {
    // What RevenueCat sends after the StoreKit purchase.
    const now = Date.now();
    const res = await call(
      'POST',
      '/v1/webhooks/revenuecat',
      {
        event: {
          id: `e2e-${now}`,
          type: 'INITIAL_PURCHASE',
          app_user_id: state.userId,
          product_id: 'dreamer.yearly',
          entitlement_ids: ['premium'],
          period_type: 'TRIAL',
          purchased_at_ms: now,
          expiration_at_ms: now + 7 * 86_400_000,
          event_timestamp_ms: now,
          store: 'APP_STORE',
          environment: 'SANDBOX',
        },
      },
      // Locally the API's own secret from .env (the script runs under dotenv).
      {
        Authorization:
          process.env.E2E_REVENUECAT_WEBHOOK_AUTH ?? process.env.REVENUECAT_WEBHOOK_AUTH ?? '',
      },
    );
    expectStatus(res, 200);
  }
  const sub = await call('GET', '/v1/subscription');
  expectStatus(sub, 200);
  if (!sub.body.isPremium) throw new Error('Not premium after the purchase');
});

step('tell a dream', async () => {
  const res = await call('POST', '/v1/dreams', {
    clientId: `e2e-${Date.now()}`,
    text: 'I was walking up endless stairs in my grandmother’s house while a lighthouse blinked outside.',
    details: { emotions: ['calm', 'confusion'], recurrence: 'sometimes', someoneSpecific: false },
  });
  expectStatus(res, 201);
  state.dreamId = res.body.id;
});

step('Analysis -> interpretation', async () => {
  const status = await until(
    'the interpretation',
    () => call('GET', `/v1/dreams/${state.dreamId}/status`),
    (r) => ['ready', 'failed'].includes(r.body.status),
  );
  if (status.body.status !== 'ready')
    throw new Error(`Interpretation failed: ${status.body.errorCode}`);
  const dream = await call('GET', `/v1/dreams/${state.dreamId}`);
  expectStatus(dream, 200);
  if (dream.body.mainLens !== 'spiritual' || !dream.body.interpretation?.lenses?.spiritual)
    throw new Error('No interpretation in the main lens');
  state.title = dream.body.title;
});

step('image', async () => {
  const dream = await until(
    'the image',
    () => call('GET', `/v1/dreams/${state.dreamId}`),
    (r) => ['ready', 'failed'].includes(r.body.image?.status),
  );
  if (dream.body.image.status !== 'ready') throw new Error('The image failed');
  const file = await fetch(dream.body.image.thumbnailUrl);
  if (!file.ok) throw new Error(`The image file is not served: HTTP ${file.status}`);
  state.imageUrl = dream.body.image.url;
});

step('voice-over of the main lens', async () => {
  const audio = await until(
    'the voice-over',
    () => call('GET', `/v1/dreams/${state.dreamId}/audio?lens=spiritual`),
    (r) => r.status === 200 && ['ready', 'failed'].includes(r.body.status),
  );
  if (audio.body.status !== 'ready' || !audio.body.wordTimings?.length)
    throw new Error('No voice-over');
});

step('journal and search', async () => {
  const list = await call('GET', '/v1/dreams');
  expectStatus(list, 200);
  if (list.body.items[0]?.id !== state.dreamId)
    throw new Error('The dream is not first in the journal');
  const found = await call('GET', '/v1/dreams?q=lighthouse');
  if (!found.body.items.some((d: { id: string }) => d.id === state.dreamId))
    throw new Error('Search does not find the dream');
});

step('insights', async () => {
  const week = await call('GET', '/v1/insights/week');
  expectStatus(week, 200);
  if (week.body.count < 1) throw new Error('The week does not count the dream');
});

step('share card', async () => {
  const card = await until(
    'the share card',
    () => call('GET', `/v1/dreams/${state.dreamId}/share-card`),
    (r) => r.status === 200,
  );
  if (card.body.width !== 1080 || card.body.height !== 1920) throw new Error('Wrong card size');
});

step('export', async () => {
  const res = await call('GET', '/v1/me/export');
  expectStatus(res, 200);
  if (!res.body.dreams?.some((d: { id: string }) => d.id === state.dreamId))
    throw new Error('The dream is missing from the export');
});

step('delete the account', async () => {
  if (smoke && process.env.E2E_DELETE_ACCOUNT !== 'true') return;
  expectStatus(await call('DELETE', '/v1/me'), 204);
  expectStatus(await call('GET', '/v1/me'), 401);
  // The files follow through the cleanup queue.
  await until(
    'the files to go',
    async () => (await fetch(state.imageUrl)).status,
    (s) => s === 404 || s === 403,
  );
});

async function main(): Promise<void> {
  console.log(`E2E journey against ${base}${smoke ? ' (staging smoke)' : ''}`);
  const started = Date.now();
  for (const [name, fn] of steps) {
    const t = Date.now();
    try {
      await fn();
      console.log(`  ok   ${name} (${Date.now() - t} ms)`);
    } catch (error) {
      console.log(`  FAIL ${name}: ${(error as Error).message}`);
      process.exit(1);
    }
  }
  console.log(
    `All ${steps.length} steps passed in ${((Date.now() - started) / 1000).toFixed(1)} s`,
  );
}

void main();
