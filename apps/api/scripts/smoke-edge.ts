/**
 * BE-12.5: what a stage looks like from outside, through the edge nginx -
 * everything the journey (e2e-journey.ts) does not see:
 *
 *   SMOKE_BASE_URL=https://staging-api.<domain> pnpm --filter @dreamer/api smoke:edge
 *
 * TLS and the redirect from http, HSTS, no framework banner, the universal-link
 * file (JSON, no redirect), webhooks refusing strangers, private routes and the
 * admin closed, oversized bodies refused. With SMOKE_ACCESS_TOKEN and
 * SMOKE_DREAM_ID it also checks the Analysis event stream arrives unbuffered.
 * Read-only: nothing is created, no provider is called.
 */

const base = (process.env.SMOKE_BASE_URL ?? 'http://localhost:3100').replace(/\/$/, '');
const https = base.startsWith('https://');
const results: Array<{ name: string; ok: boolean; note: string }> = [];

async function check(name: string, fn: () => Promise<string | void>): Promise<void> {
  try {
    results.push({ name, ok: true, note: (await fn()) ?? '' });
  } catch (error) {
    results.push({ name, ok: false, note: (error as Error).message });
  }
}

function must(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const get = (path: string, init: RequestInit = {}) =>
  fetch(`${base}${path}`, { redirect: 'manual', ...init });

async function main(): Promise<void> {
  await check('health', async () => {
    const res = await get('/health');
    const body = (await res.json()) as { services?: Record<string, string> };
    must(res.status === 200, `HTTP ${res.status}`);
    must(
      body.services?.database === 'up' && body.services?.redis === 'up',
      `services ${JSON.stringify(body.services)}`,
    );
    return `version ${(body as { version?: string }).version}`;
  });

  if (https) {
    await check('http redirects to https', async () => {
      // SMOKE_HTTP_URL: only when port 80 is mapped elsewhere (a local run).
      const plain = process.env.SMOKE_HTTP_URL ?? base.replace('https://', 'http://');
      const res = await fetch(`${plain}/health`, {
        redirect: 'manual',
      });
      must(res.status === 301, `HTTP ${res.status}`);
      must(res.headers.get('location')?.startsWith('https://'), 'no https location');
    });
    await check('HSTS', async () => {
      const res = await get('/health');
      must(res.headers.get('strict-transport-security'), 'no Strict-Transport-Security');
    });
  }

  await check('no framework banner', async () => {
    const res = await get('/health');
    must(!res.headers.get('x-powered-by'), `x-powered-by: ${res.headers.get('x-powered-by')}`);
  });

  await check('apple-app-site-association', async () => {
    const res = await get('/.well-known/apple-app-site-association');
    // Apple's CDN refuses redirects and wants JSON at exactly this path.
    must(res.status === 200, `HTTP ${res.status} (404 = APPLE_TEAM_ID not set)`);
    must(res.headers.get('content-type')?.includes('application/json'), 'not JSON');
    const body = (await res.json()) as { applinks?: { details?: Array<{ appIDs?: string[] }> } };
    const ids = body.applinks?.details?.[0]?.appIDs ?? [];
    must(ids.length > 0, 'no appIDs');
    return ids.join(', ');
  });

  await check('RevenueCat webhook refuses a stranger', async () => {
    const res = await get('/v1/webhooks/revenuecat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: { id: 'smoke', type: 'TEST' } }),
    });
    must(res.status === 401, `HTTP ${res.status}`);
  });

  await check('kie.ai callback refuses a wrong secret', async () => {
    const res = await get('/v1/webhooks/kie?secret=smoke-wrong', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 200, data: { taskId: 'smoke' } }),
    });
    must(res.status === 401, `HTTP ${res.status}`);
  });

  await check('private routes need a token', async () => {
    const res = await get('/v1/me');
    const body = (await res.json()) as { error?: { code?: string } };
    must(res.status === 401 && body.error?.code, `HTTP ${res.status} ${JSON.stringify(body)}`);
  });

  await check('admin is closed', async () => {
    const res = await get('/admin');
    // Mounted: AdminJS sends a stranger to its login page; not mounted: 404.
    const toLogin = res.status === 302 && /\/admin\/login$/.test(res.headers.get('location') ?? '');
    must(toLogin || res.status === 404, `HTTP ${res.status} ${res.headers.get('location') ?? ''}`);
    return toLogin ? 'login required' : 'not mounted';
  });

  await check('oversized body refused', async () => {
    const res = await get('/v1/auth/email/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'x'.repeat(2_000_000) }),
    });
    must(res.status === 413, `HTTP ${res.status}`);
  });

  const token = process.env.SMOKE_ACCESS_TOKEN;
  const dreamId = process.env.SMOKE_DREAM_ID;
  if (token && dreamId)
    await check('event stream arrives unbuffered', async () => {
      const started = Date.now();
      const controller = new AbortController();
      const res = await get(`/v1/dreams/${dreamId}/events`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
        signal: controller.signal,
      });
      must(res.status === 200 && res.body, `HTTP ${res.status}`);
      const reader = res.body!.getReader();
      // The snapshot is written at once; a buffering proxy would hold it back.
      const first = await Promise.race([
        reader.read(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('no event within 3 s - buffered?')), 3000),
        ),
      ]);
      controller.abort();
      must(!first.done, 'stream closed at once');
      return `first event after ${Date.now() - started} ms`;
    });

  console.log(`Edge smoke against ${base}`);
  for (const r of results)
    console.log(`  ${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${r.note ? ` - ${r.note}` : ''}`);
  const failed = results.filter((r) => !r.ok).length;
  console.log(failed ? `${failed} of ${results.length} failed` : `All ${results.length} passed`);
  process.exit(failed ? 1 : 0);
}

void main();

// A module, not a global script: its main() must not meet another script's.
export {};
