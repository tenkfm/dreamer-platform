import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppConfigService } from '../config/app-config.service';
import { MemoryTransport, OutboxTransport, ResendTransport } from '../email/email.transport';
import { ChannelAlerter } from '../monitoring/alerter';
import { PostHogAdminClient } from './posthog-admin.client';
import { RevenueCatClient } from './revenuecat.client';

function config(values: Record<string, unknown>) {
  return {
    get: (key: string) => values[key] ?? '',
    warnIfMissing: (_what: string, ...keys: string[]) => keys.every((k) => !!values[k]),
  } as unknown as AppConfigService;
}

/** fetch answering from a list, recording what was asked. */
function stubFetch(...answers: Array<{ status: number; body?: unknown }>) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      const answer = answers.shift() ?? { status: 200, body: {} };
      return new Response(answer.body === undefined ? null : JSON.stringify(answer.body), {
        status: answer.status,
      });
    }),
  );
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe('PostHogAdminClient', () => {
  const configured = config({
    POSTHOG_HOST: 'https://eu.i.posthog.com',
    POSTHOG_PERSONAL_API_KEY: 'phx_personal',
    POSTHOG_PROJECT_ID: '4242',
  });

  it('deletes the person and their events on the app host, not the ingestion one', async () => {
    const calls = stubFetch(
      { status: 200, body: { results: [{ id: 7 }, { id: 8 }] } },
      { status: 204 },
      { status: 404 },
    );
    expect(await new PostHogAdminClient(configured).deletePerson('user-1')).toBe('done');
    expect(calls.map((c) => [c.init?.method ?? 'GET', c.url])).toEqual([
      ['GET', 'https://eu.posthog.com/api/projects/4242/persons/?distinct_id=user-1'],
      ['DELETE', 'https://eu.posthog.com/api/projects/4242/persons/7/?delete_events=true'],
      ['DELETE', 'https://eu.posthog.com/api/projects/4242/persons/8/?delete_events=true'],
    ]);
    expect((calls[0]!.init?.headers as Record<string, string>).Authorization).toBe(
      'Bearer phx_personal',
    );
  });

  it('is skipped without keys and fails loudly on errors', async () => {
    expect(await new PostHogAdminClient(config({})).deletePerson('u')).toBe('skipped');
    stubFetch({ status: 500 });
    await expect(new PostHogAdminClient(configured).deletePerson('u')).rejects.toThrow(/HTTP 500/);
  });
});

describe('RevenueCatClient (API v2)', () => {
  const configured = config({ REVENUECAT_API_KEY: 'sk_test', REVENUECAT_PROJECT_ID: 'proj1' });
  const base = 'https://api.revenuecat.com/v2/projects/proj1';
  // Shapes recorded from the real project (2026-09-30).
  const customer = {
    id: 'user-1',
    active_entitlements: { items: [{ entitlement_id: 'entl1', expires_at: 1790802170590 }] },
  };
  const subscriptions = {
    items: [
      {
        status: 'trialing',
        auto_renewal_status: 'will_renew',
        gives_access: true,
        current_period_ends_at: 1790802170590,
        store: 'app_store',
        environment: 'sandbox',
        product_id: 'prod1',
        entitlements: { items: [{ lookup_key: 'premium' }] },
      },
    ],
  };

  it('reads a customer: subscriptions with their store ids, active entitlements by key', async () => {
    const calls = stubFetch(
      { status: 200, body: customer },
      { status: 200, body: subscriptions },
      { status: 200, body: { id: 'prod1', store_identifier: 'dreamer.yearly' } },
      { status: 200, body: { items: [{ id: 'entl1', lookup_key: 'premium' }] } },
      // The second read: product and entitlement lookups are cached.
      { status: 200, body: customer },
      { status: 200, body: subscriptions },
      { status: 404 },
    );
    const client = new RevenueCatClient(configured);
    const first = await client.getCustomer('user-1');
    expect(first).toEqual({
      subscriptions: [
        expect.objectContaining({ status: 'trialing', productStoreId: 'dreamer.yearly' }),
      ],
      activeEntitlements: [{ lookupKey: 'premium', expiresAt: 1790802170590 }],
    });
    expect(calls.map((c) => c.url)).toEqual([
      `${base}/customers/user-1`,
      `${base}/customers/user-1/subscriptions?limit=20`,
      `${base}/products/prod1`,
      `${base}/entitlements?limit=100`,
    ]);
    expect((calls[0]!.init?.headers as Record<string, string>).Authorization).toBe(
      'Bearer sk_test',
    );
    await client.getCustomer('user-1');
    expect(calls).toHaveLength(6);
    expect(await client.getCustomer('never-seen')).toBeNull();
  });

  it('deletes a customer; one that never bought is done too', async () => {
    const calls = stubFetch({ status: 200, body: {} }, { status: 404 });
    const client = new RevenueCatClient(configured);
    expect(await client.deleteCustomer('user-1')).toBe('done');
    expect(await client.deleteCustomer('never-bought')).toBe('done');
    expect(calls[0]).toMatchObject({ url: `${base}/customers/user-1`, init: { method: 'DELETE' } });
  });

  it('is skipped without a key and fails loudly on errors', async () => {
    const off = new RevenueCatClient(config({ REVENUECAT_API_KEY: 'sk_test' }));
    expect(await off.getCustomer('u')).toBeNull();
    expect(await off.deleteCustomer('u')).toBe('skipped');
    stubFetch({ status: 503 }, { status: 500 });
    await expect(new RevenueCatClient(configured).getCustomer('u')).rejects.toThrow(/503/);
    await expect(new RevenueCatClient(configured).deleteCustomer('u')).rejects.toThrow(/500/);
  });
});

describe('ChannelAlerter', () => {
  it('sends to Telegram when set up', async () => {
    const calls = stubFetch({ status: 200, body: { ok: true } });
    const email = new MemoryTransport();
    await new ChannelAlerter(
      config({
        ALERTS_TELEGRAM_BOT_TOKEN: 'bot-token',
        ALERTS_TELEGRAM_CHAT_ID: '-100',
        APP_URL: 'https://staging-api.dreamerapp.io',
      }),
      email,
    ).send('Queue interpret: 3 of 10 failed');
    expect(calls[0]!.url).toBe('https://api.telegram.org/botbot-token/sendMessage');
    expect(JSON.parse(String(calls[0]!.init?.body))).toEqual({
      chat_id: '-100',
      text: 'Dreamer staging-api.dreamerapp.io: Queue interpret: 3 of 10 failed',
    });
    expect(email.sent).toHaveLength(0);
  });

  it('falls back to email, and never throws when delivery fails', async () => {
    const email = new MemoryTransport();
    await new ChannelAlerter(config({ ALERTS_EMAIL: 'ops@example.com' }), email).send(
      'Cost <high> & rising',
    );
    expect(email.sent[0]).toMatchObject({
      to: 'ops@example.com',
      subject: 'Dreamer API alert',
      tag: 'alert',
    });
    expect(email.sent[0]!.html).toBe('<p>Cost &lt;high&gt; &amp; rising</p>');

    stubFetch({ status: 502 });
    await expect(
      new ChannelAlerter(
        config({ ALERTS_TELEGRAM_BOT_TOKEN: 't', ALERTS_TELEGRAM_CHAT_ID: 'c' }),
        email,
      ).send('x'),
    ).resolves.toBeUndefined();
  });
});

describe('email transports', () => {
  const message = {
    to: 'anna@example.com',
    subject: 'Sign in',
    html: '<a href="x">Sign in</a>',
    text: 'Sign in: x',
    tag: 'magic_link',
  };

  it('Resend: sends with the sender and a tag, and refuses loudly', async () => {
    const transport = new ResendTransport('re_test', 'Dreamer <hello@dreamer.test>');
    const send = vi
      .fn()
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { name: 'validation_error' } });
    (transport as unknown as { client: { emails: { send: typeof send } } }).client.emails.send =
      send;
    await transport.send(message);
    expect(send.mock.calls[0]![0]).toMatchObject({
      from: 'Dreamer <hello@dreamer.test>',
      to: 'anna@example.com',
      tags: [{ name: 'type', value: 'magic_link' }],
    });
    await expect(transport.send(message)).rejects.toThrow(/validation_error/);
  });

  it('Outbox: writes each email to a file for local development', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dreamer-outbox-'));
    try {
      await new OutboxTransport(dir).send(message);
      const files = readdirSync(dir);
      expect(files).toHaveLength(1);
      expect(readFileSync(join(dir, files[0]!), 'utf8')).toContain('Sign in');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
