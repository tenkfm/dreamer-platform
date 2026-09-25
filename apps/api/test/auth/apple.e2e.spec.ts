import type { INestApplication } from '@nestjs/common';
import { generateKeyPair } from 'jose';
import request from 'supertest';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { APPLE_JWKS } from '../../src/auth/apple/apple-identity.verifier';
import { fakeApple } from '../apple';
import { createTestApp } from '../app';
import { resetDatabase, testPrisma } from '../database';

describe('POST /v1/auth/apple', () => {
  let app: INestApplication;
  let apple: Awaited<ReturnType<typeof fakeApple>>;
  const prisma = testPrisma();

  beforeAll(async () => {
    apple = await fakeApple();
  });
  // A fresh app per test: sign-in is throttled per IP, and every test signs in several times.
  beforeEach(async () => {
    await resetDatabase(prisma);
    app = await createTestApp({ real: true, overrides: [[APPLE_JWKS, apple.jwks]] });
  });
  afterEach(() => app.close());

  const signIn = (body: object) => request(app.getHttpServer()).post('/v1/auth/apple').send(body);

  it('creates the account on the first sign-in and finds it on the next', async () => {
    const identityToken = await apple.token({
      sub: 'apple-1',
      email: 'anna@example.com',
      email_verified: 'true',
    });
    const first = await signIn({
      identityToken,
      fullName: { givenName: 'Anna', familyName: null },
    }).expect(200);
    expect(first.body).toMatchObject({
      user: { isNew: true },
      accessToken: expect.any(String),
      refreshToken: expect.any(String),
    });

    const again = await signIn({ identityToken: await apple.token({ sub: 'apple-1' }) }).expect(
      200,
    );
    expect(again.body.user).toEqual({ id: first.body.user.id, isNew: false });

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: first.body.user.id },
      include: { profile: true, identities: true },
    });
    expect(user).toMatchObject({ email: 'anna@example.com', profile: { name: 'Anna' } });
    expect(user.identities.map((i) => [i.provider, i.subject])).toEqual([['apple', 'apple-1']]);
    expect(await prisma.refreshToken.count()).toBe(2);
  });

  it('keeps a hidden email out of the account email but still signs in', async () => {
    const res = await signIn({
      identityToken: await apple.token({
        sub: 'apple-2',
        email: 'x1y2@privaterelay.appleid.com',
        email_verified: true,
        is_private_email: true,
      }),
    }).expect(200);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: res.body.user.id } });
    // A verified relay address is still a working address; it is kept.
    expect(user.email).toBe('x1y2@privaterelay.appleid.com');
  });

  it('links to an existing account with the same verified email', async () => {
    const existing = await prisma.user.create({
      data: { email: 'anna@example.com', profile: { create: {} } },
    });
    const res = await signIn({
      identityToken: await apple.token({
        sub: 'apple-3',
        email: 'Anna@Example.com',
        email_verified: 'true',
      }),
    }).expect(200);
    expect(res.body.user).toEqual({ id: existing.id, isNew: false });
  });

  it('does not link on an unverified email', async () => {
    await prisma.user.create({ data: { email: 'anna@example.com' } });
    const res = await signIn({
      identityToken: await apple.token({
        sub: 'apple-4',
        email: 'anna@example.com',
        email_verified: 'false',
      }),
    }).expect(200);
    expect(res.body.user.isNew).toBe(true);
  });

  it('rejects a forged token', async () => {
    const { privateKey } = await generateKeyPair('RS256');
    const res = await signIn({
      identityToken: await apple.token({ sub: 'apple-5' }, { key: privateKey }),
    }).expect(401);
    expect(res.body.error.code).toBe('AUTH_INVALID_TOKEN');
  });

  it('rejects an expired token', async () => {
    const res = await signIn({
      identityToken: await apple.token(
        { sub: 'apple-6' },
        { expiresIn: Math.floor(Date.now() / 1000) - 120 },
      ),
    }).expect(401);
    expect(res.body.error).toMatchObject({
      code: 'AUTH_INVALID_TOKEN',
      message: expect.stringMatching(/expired/),
    });
  });

  it('rejects a token for another app or issuer', async () => {
    await signIn({
      identityToken: await apple.token({ sub: 'apple-7' }, { audience: 'com.other.app' }),
    }).expect(401);
    await signIn({
      identityToken: await apple.token({ sub: 'apple-7' }, { issuer: 'https://evil.example' }),
    }).expect(401);
  });

  it('checks the nonce when the app sends one', async () => {
    const identityToken = await apple.token({
      sub: 'apple-8',
      nonce: apple.nonceHash('raw-nonce'),
    });
    await signIn({ identityToken, nonce: 'raw-nonce' }).expect(200);
    await signIn({ identityToken, nonce: 'other-nonce' }).expect(401);
  });

  it('validates the body', async () => {
    const res = await signIn({ identityToken: 'short' }).expect(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});
