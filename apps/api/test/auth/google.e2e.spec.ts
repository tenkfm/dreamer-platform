import type { INestApplication } from '@nestjs/common';
import { generateKeyPair } from 'jose';
import request from 'supertest';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GOOGLE_JWKS,
  GoogleIdentityVerifier,
} from '../../src/auth/google/google-identity.verifier';
import { fakeApple } from '../apple';
import { createTestApp } from '../app';
import { resetDatabase, testPrisma } from '../database';

const IOS_CLIENT = 'test-ios.apps.googleusercontent.com';
const WEB_CLIENT = 'test-web.apps.googleusercontent.com';

describe('POST /v1/auth/google', () => {
  let app: INestApplication;
  // The same stand-in as for Apple: our own key pair as a local JWKS, Google's issuer and audience.
  let google: Awaited<ReturnType<typeof fakeApple>>;
  const prisma = testPrisma();
  const token = (
    claims: Record<string, unknown> & { sub: string },
    options: Parameters<typeof google.token>[1] = {},
  ) =>
    google.token(claims, {
      issuer: 'https://accounts.google.com',
      audience: IOS_CLIENT,
      ...options,
    });

  beforeAll(async () => {
    google = await fakeApple(IOS_CLIENT);
  });
  // A fresh app per test: sign-in is throttled per IP.
  beforeEach(async () => {
    await resetDatabase(prisma);
    app = await createTestApp({ real: true, overrides: [[GOOGLE_JWKS, google.jwks]] });
  });
  afterEach(() => app.close());

  const signIn = (body: object) => request(app.getHttpServer()).post('/v1/auth/google').send(body);

  it('creates the account on the first sign-in, with the name, and finds it on the next', async () => {
    const first = await signIn({
      idToken: await token({
        sub: 'g-1',
        email: 'Anna@Example.com',
        email_verified: true,
        name: 'Anna Petrova',
      }),
    }).expect(200);
    expect(first.body).toMatchObject({ user: { isNew: true }, accessToken: expect.any(String) });

    const again = await signIn({ idToken: await token({ sub: 'g-1' }) }).expect(200);
    expect(again.body.user).toEqual({ id: first.body.user.id, isNew: false });

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: first.body.user.id },
      include: { profile: true, identities: true },
    });
    expect(user).toMatchObject({ email: 'anna@example.com', profile: { name: 'Anna Petrova' } });
    expect(user.identities.map((i) => [i.provider, i.subject])).toEqual([['google', 'g-1']]);
  });

  it('links to the account that already has the verified email (email link, Apple)', async () => {
    const existing = await prisma.user.create({
      data: {
        email: 'bob@example.com',
        emailVerifiedAt: new Date(),
        profile: { create: {} },
        identities: {
          create: { provider: 'email', subject: 'bob@example.com', email: 'bob@example.com' },
        },
      },
    });
    const res = await signIn({
      idToken: await token({ sub: 'g-2', email: 'bob@example.com', email_verified: true }),
    }).expect(200);
    expect(res.body.user).toEqual({ id: existing.id, isNew: false });
    expect(
      (await prisma.authIdentity.findMany({ where: { userId: existing.id } }))
        .map((i) => i.provider)
        .sort(),
    ).toEqual(['email', 'google']);
  });

  it('an unverified email is never used to link, and never becomes the account email', async () => {
    await prisma.user.create({ data: { email: 'carol@example.com', profile: { create: {} } } });
    const res = await signIn({
      idToken: await token({ sub: 'g-3', email: 'carol@example.com', email_verified: false }),
    }).expect(200);
    expect(res.body.user.isNew).toBe(true);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: res.body.user.id } })).email,
    ).toBeNull();
  });

  it('accepts any of our client ids and the short issuer; the nonce must match when sent', async () => {
    await signIn({
      idToken: await token({ sub: 'g-4' }, { audience: WEB_CLIENT, issuer: 'accounts.google.com' }),
    }).expect(200);
    await signIn({ idToken: await token({ sub: 'g-4', nonce: 'n-1' }), nonce: 'n-1' }).expect(200);
    const wrong = await signIn({
      idToken: await token({ sub: 'g-4', nonce: 'n-1' }),
      nonce: 'n-2',
    }).expect(401);
    expect(wrong.body.error.code).toBe('AUTH_INVALID_TOKEN');
  });

  it('refuses a foreign audience, a foreign issuer, a forged signature and an expired token', async () => {
    const other = await generateKeyPair('RS256');
    for (const idToken of [
      await token({ sub: 'g-5' }, { audience: 'someone-else.apps.googleusercontent.com' }),
      await token({ sub: 'g-5' }, { issuer: 'https://appleid.apple.com' }),
      await token({ sub: 'g-5' }, { key: other.privateKey }),
      await token({ sub: 'g-5' }, { expiresIn: '-5m' }),
    ]) {
      const res = await signIn({ idToken }).expect(401);
      expect(res.body.error.code).toBe('AUTH_INVALID_TOKEN');
    }
    expect(await prisma.user.count()).toBe(0);
  });

  it('answers PROVIDER_UNAVAILABLE while no client id is configured', async () => {
    vi.spyOn(app.get(GoogleIdentityVerifier), 'configured', 'get').mockReturnValue(false);
    const res = await signIn({ idToken: await token({ sub: 'g-6' }) }).expect(503);
    expect(res.body.error.code).toBe('PROVIDER_UNAVAILABLE');
  });
});
