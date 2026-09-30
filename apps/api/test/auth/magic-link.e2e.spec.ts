import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { UniversalLinksController } from '../../src/auth/universal-links.controller';
import type { AppConfigService } from '../../src/config/app-config.service';
import { sha256 } from '../../src/crypto/tokens';
import { EMAIL_TRANSPORT, MemoryTransport } from '../../src/email/email.transport';
import { createTestApp } from '../app';
import { resetDatabase, testPrisma } from '../database';
import { resetRedis } from '../redis';

describe('email sign-in', () => {
  let app: INestApplication;
  let outbox: MemoryTransport;
  const prisma = testPrisma();

  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    outbox = new MemoryTransport();
    app = await createTestApp({ real: true, overrides: [[EMAIL_TRANSPORT, outbox]] });
  });
  afterEach(() => app.close());

  const http = () => request(app.getHttpServer());
  const requestLink = (email: string) => http().post('/v1/auth/email/request').send({ email });
  const tokenFromOutbox = (i = outbox.sent.length - 1) => {
    const match = /token=([\w-]+)/.exec(outbox.sent[i]?.text ?? '');
    if (!match?.[1]) throw new Error('No link in the email');
    return match[1];
  };

  it('emails a link and stores only its hash', async () => {
    await requestLink('Anna@Example.com').expect(202, { sent: true });
    expect(outbox.sent).toHaveLength(1);
    expect(outbox.sent[0]).toMatchObject({
      to: 'anna@example.com',
      subject: 'Your Dreamer sign-in link',
      tag: 'magic_link',
    });
    expect(outbox.sent[0]?.html).toContain('/auth/verify?token=');
    const token = tokenFromOutbox();
    const row = await prisma.magicLinkToken.findFirstOrThrow();
    expect(row.tokenHash).toBe(sha256(token));
    expect(JSON.stringify(row)).not.toContain(token);
  });

  it('signs up with the link once; the same link again is refused', async () => {
    await requestLink('anna@example.com').expect(202);
    const token = tokenFromOutbox();
    const first = await http().post('/v1/auth/email/verify').send({ token }).expect(200);
    expect(first.body.user.isNew).toBe(true);
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: first.body.user.id },
      include: { profile: true },
    });
    expect(user.email).toBe('anna@example.com');
    expect(user.emailVerifiedAt).not.toBeNull();
    expect(user.profile).not.toBeNull();

    const again = await http().post('/v1/auth/email/verify').send({ token }).expect(401);
    expect(again.body.error.code).toBe('AUTH_LINK_EXPIRED');
  });

  it('signs an existing account in', async () => {
    const existing = await prisma.user.create({ data: { email: 'anna@example.com' } });
    await requestLink('anna@example.com').expect(202);
    const res = await http()
      .post('/v1/auth/email/verify')
      .send({ token: tokenFromOutbox() })
      .expect(200);
    expect(res.body.user).toEqual({ id: existing.id, isNew: false });
  });

  it('refuses an expired link', async () => {
    await requestLink('anna@example.com').expect(202);
    await prisma.magicLinkToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await http().post('/v1/auth/email/verify').send({ token: tokenFromOutbox() }).expect(401);
  });

  it('allows five emails an hour per address', async () => {
    for (let i = 0; i < 5; i++)
      await requestLink('anna@example.com').set('X-Forwarded-For', `10.0.0.${i}`).expect(202);
    const res = await requestLink('anna@example.com')
      .set('X-Forwarded-For', '10.0.0.99')
      .expect(429);
    expect(res.body.error).toMatchObject({
      code: 'RATE_LIMITED',
      details: { retryAfterSec: expect.any(Number) },
    });
    expect(res.headers['retry-after']).toBeDefined();
  });

  it('allows five emails an hour per IP', async () => {
    for (let i = 0; i < 5; i++)
      await requestLink(`user${i}@example.com`).set('X-Forwarded-For', '10.1.1.1').expect(202);
    await requestLink('other@example.com').set('X-Forwarded-For', '10.1.1.1').expect(429);
  });

  it('answers 503 when the email cannot be sent', async () => {
    outbox.send = async () => {
      throw new Error('smtp down');
    };
    const res = await requestLink('anna@example.com').expect(503);
    expect(res.body.error.code).toBe('PROVIDER_UNAVAILABLE');
  });

  it('serves the fallback page without echoing the token', async () => {
    const res = await http().get('/auth/verify?token=secret-token-value').expect(200);
    expect(res.text).toContain('Open this link on your iPhone');
    expect(res.text).not.toContain('secret-token-value');
  });
});

describe('apple-app-site-association', () => {
  // A unit test: the env is validated once per process, so the team id cannot be switched on per test.
  const controller = (team: string) =>
    new UniversalLinksController({
      get: (key: string) =>
        ({ APPLE_TEAM_ID: team, APPLE_BUNDLE_ID: 'com.braincode.dreamer.io' })[key],
    } as unknown as AppConfigService);

  it('routes /auth/verify links to the app once the team id is known', () => {
    expect(controller('TEAM123456').association().applinks.details[0]).toEqual({
      appIDs: ['TEAM123456.com.braincode.dreamer.io'],
      components: [{ '/': '/auth/verify*' }],
    });
  });

  it('is absent until then', () => {
    expect(() => controller('').association()).toThrow(/not configured/);
  });
});
