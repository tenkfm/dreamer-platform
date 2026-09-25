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

describe('RevenueCatClient', () => {
  const configured = config({ REVENUECAT_SECRET_API_KEY: 'sk_test' });

  it('reads a subscriber, null when unknown, and deletes one', async () => {
    const calls = stubFetch(
      { status: 200, body: { subscriber: { entitlements: {} } } },
      { status: 404 },
      { status: 200, body: {} },
      { status: 404 },
    );
    const client = new RevenueCatClient(configured);
    expect(await client.getSubscriber('user-1')).toEqual({ entitlements: {} });
    expect(await client.getSubscriber('user-2')).toBeNull();
    expect(await client.deleteSubscriber('user-1')).toBe('done');
    expect(await client.deleteSubscriber('never-bought')).toBe('done');
    expect(calls[0]!.url).toBe('https://api.revenuecat.com/v1/subscribers/user-1');
    expect((calls[0]!.init?.headers as Record<string, string>).Authorization).toBe(
      'Bearer sk_test',
    );
    expect(calls[2]!.init?.method).toBe('DELETE');
  });

  it('is skipped without a key and fails loudly on errors', async () => {
    const off = new RevenueCatClient(config({}));
    expect(await off.getSubscriber('u')).toBeNull();
    expect(await off.deleteSubscriber('u')).toBe('skipped');
    stubFetch({ status: 503 }, { status: 500 });
    await expect(new RevenueCatClient(configured).getSubscriber('u')).rejects.toThrow(/503/);
    await expect(new RevenueCatClient(configured).deleteSubscriber('u')).rejects.toThrow(/500/);
  });
});

describe('ChannelAlerter', () => {
  it('sends to Telegram when set up', async () => {
    const calls = stubFetch({ status: 200, body: { ok: true } });
    const email = new MemoryTransport();
    await new ChannelAlerter(
      config({ ALERTS_TELEGRAM_BOT_TOKEN: 'bot-token', ALERTS_TELEGRAM_CHAT_ID: '-100' }),
      email,
    ).send('Queue interpret: 3 of 10 failed');
    expect(calls[0]!.url).toBe('https://api.telegram.org/botbot-token/sendMessage');
    expect(JSON.parse(String(calls[0]!.init?.body))).toEqual({
      chat_id: '-100',
      text: 'Dreamer API: Queue interpret: 3 of 10 failed',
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
