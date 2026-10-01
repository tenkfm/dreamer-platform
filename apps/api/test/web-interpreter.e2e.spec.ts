import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppConfigService } from '../src/config/app-config.service';
import { EMAIL_TRANSPORT, MemoryTransport } from '../src/email/email.transport';
import { BrowserService } from '../src/share/browser.service';
import { createTestApp } from './app';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const DEVICE = '0f8fad5b-d9cb-469f-a165-70867728950e';
const OTHER = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const DREAM =
  'I was climbing a staircase in my old school and the steps kept turning into water under my feet.';

describe('web interpreter', () => {
  let app: INestApplication;
  let outbox: MemoryTransport;
  const prisma = testPrisma();
  const renders: string[] = [];

  /** `env`: settings read at request time, over the test env. */
  async function boot(env: Record<string, unknown> = {}) {
    outbox = new MemoryTransport();
    app = await createTestApp({
      real: true,
      overrides: [
        [EMAIL_TRANSPORT, outbox],
        [
          BrowserService,
          {
            screenshot: async (html: string) => {
              renders.push(html);
              return Buffer.from('png');
            },
          },
        ],
      ],
    });
    const config = app.get(AppConfigService);
    const read = config.get.bind(config);
    config.get = ((key: string) => (key in env ? env[key] : read(key as never))) as never;
  }

  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    renders.length = 0;
  });
  afterEach(() => app.close());

  const http = () => request(app.getHttpServer());
  const interpret = (body: Record<string, unknown> = {}) =>
    http()
      .post('/v1/web/interpret')
      .send({ text: DREAM, emotions: ['anxious'], deviceId: DEVICE, ...body });

  it('reads a dream through one lens with three symbols, stored encrypted', async () => {
    await boot();
    const { body } = await interpret().expect(200);
    expect(body).toMatchObject({ lens: 'psychology', safetyFlag: false, remainingToday: 2 });
    expect(body.text.split(/\s+/).length).toBeGreaterThanOrEqual(100);
    expect(body.symbols).toHaveLength(3);
    const row = await prisma.webInterpretation.findUniqueOrThrow({ where: { id: body.id } });
    expect(row.emotions).toEqual(['anxious']);
    expect(JSON.stringify(row)).not.toContain('staircase');
    expect(row.deviceHash).not.toContain(DEVICE);
    expect(await prisma.aiUsage.count({ where: { kind: 'web_interpret' } })).toBe(1);
  });

  it('allows three a day per browser, then answers LIMIT_REACHED', async () => {
    await boot();
    for (const left of [2, 1, 0])
      expect((await interpret().expect(200)).body.remainingToday).toBe(left);
    const refused = await interpret().expect(429);
    expect(refused.body.error).toMatchObject({ code: 'LIMIT_REACHED' });
    // Another browser on the same connection still has its own.
    await interpret({ deviceId: OTHER }).expect(200);
  });

  it('meets a crisis with the safety flag and no symbols', async () => {
    await boot();
    const { body } = await interpret({
      text: 'In the dream I kept saying I want to die and nobody heard me at all.',
    }).expect(200);
    expect(body).toMatchObject({ safetyFlag: true, symbols: [] });
    await http()
      .post(`/v1/web/interpretations/${body.id}/share`)
      .send({ deviceId: DEVICE })
      .expect(409);
  });

  it('shares only for its own browser; the page shows the reading, never the dream', async () => {
    await boot();
    const { body } = await interpret().expect(200);
    await http().get(`/v1/web/share/${body.id}`).expect(404);
    await http()
      .post(`/v1/web/interpretations/${body.id}/share`)
      .send({ deviceId: OTHER })
      .expect(404);
    const shared = await http()
      .post(`/v1/web/interpretations/${body.id}/share`)
      .send({ deviceId: DEVICE })
      .expect(200);
    expect(shared.body.url).toBe(`https://dreamerapp.io/d/${body.id}`);

    const page = await http().get(`/v1/web/share/${body.id}`).expect(200);
    expect(page.headers['content-type']).toContain('text/html');
    expect(page.headers['x-robots-tag']).toContain('noindex');
    expect(page.text).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(page.text).toContain(`og:image" content="https://dreamerapp.io/d/${body.id}/card.png"`);
    expect(page.text).toContain('ct=web_share');
    expect(page.text).not.toContain('staircase in my old school');

    const card = await http().get(`/v1/web/share/${body.id}/card.png`).expect(200);
    expect(card.headers['content-type']).toContain('image/png');
    await http().get(`/v1/web/share/${body.id}/card.png`).expect(200);
    expect(renders).toHaveLength(1); // cached after the first render
  });

  it('emails the App Store link once, keeps consent, and the waitlist separately', async () => {
    await boot();
    const lead = (body: Record<string, unknown>) =>
      http()
        .post('/v1/web/leads')
        .send({ email: 'Anna@Example.com', source: 'send_to_phone', deviceId: DEVICE, ...body });
    await lead({ marketingConsent: true }).expect(200, { ok: true });
    await lead({ marketingConsent: false }).expect(200);
    expect(outbox.sent).toHaveLength(1);
    expect(outbox.sent[0]).toMatchObject({ to: 'anna@example.com', tag: 'web_send_to_phone' });
    expect(outbox.sent[0]?.text).toContain('https://apps.apple.com/app/id6817921054?ct=web_email');
    const row = await prisma.webLead.findFirstOrThrow({ where: { source: 'send_to_phone' } });
    expect(row).toMatchObject({ email: 'anna@example.com', marketingConsent: true });

    await lead({ source: 'android_waitlist' }).expect(200);
    expect(outbox.sent[1]).toMatchObject({ tag: 'web_android_waitlist' });
    await lead({ email: 'not-an-email' }).expect(400);
  });

  it('holds one visitor to WEB_REQUESTS_PER_MINUTE', async () => {
    await boot({ WEB_REQUESTS_PER_MINUTE: 3 });
    for (let i = 0; i < 3; i++) await http().get('/v1/web/config').expect(200);
    const refused = await http().get('/v1/web/config').expect(429);
    expect(refused.body.error.code).toBe('RATE_LIMITED');
  });

  it('accepts funnel events and refuses unknown ones', async () => {
    await boot();
    await http()
      .post('/v1/web/events')
      .send({ event: 'appstore_click', deviceId: DEVICE, platform: 'ios', cta: 'button' })
      .expect(204);
    await http()
      .post('/v1/web/events')
      .send({ event: 'dream_text', deviceId: DEVICE, platform: 'ios' })
      .expect(400);
  });

  it('answers only the site proxy once WEB_PROXY_KEY is set', async () => {
    await boot({ WEB_PROXY_KEY: 'proxy-secret' });
    await http().get('/v1/web/config').expect(401);
    await http().get('/v1/web/config').set('x-web-proxy-key', 'wrong').expect(401);
    const { body } = await http()
      .get('/v1/web/config')
      .set('x-web-proxy-key', 'proxy-secret')
      .expect(200);
    expect(body).toEqual({ turnstileSiteKey: null, dailyLimit: 3 });
  });

  it('wants a Turnstile token once TURNSTILE_SECRET_KEY is set', async () => {
    await boot({ TURNSTILE_SECRET_KEY: 'secret', TURNSTILE_SITE_KEY: '0x4AAA' });
    expect((await http().get('/v1/web/config').expect(200)).body.turnstileSiteKey).toBe('0x4AAA');
    const refused = await interpret().expect(403);
    expect(refused.body.error.code).toBe('BOT_CHECK_FAILED');
    expect(await prisma.webInterpretation.count()).toBe(0);
  });
});
