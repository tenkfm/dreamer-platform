import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { APP_ATTEST_SETTINGS } from '../src/attest/app-attest.service';
import { requestClientData } from '../src/attest/app-attest.verify';
import { APP_ATTEST_MODE, type AppAttestMode } from '../src/attest/attested';
import { fakeApple, TEST_APP_ID } from './app-attest';
import { createTestApp } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();

describe('App Attest', () => {
  let app: INestApplication;
  let apple: Awaited<ReturnType<typeof fakeApple>>;

  async function boot(mode: AppAttestMode) {
    apple = await fakeApple();
    app = await createTestApp({
      real: true,
      overrides: [
        [APP_ATTEST_MODE, mode],
        [APP_ATTEST_SETTINGS, { rootPem: apple.rootPem, appId: TEST_APP_ID }],
      ],
    });
  }
  beforeEach(() => Promise.all([resetDatabase(prisma), resetRedis()]));
  afterEach(() => app.close());

  const server = () => app.getHttpServer();

  /** What the app does once per key: challenge, attest, register. */
  async function attestedDevice(auth: Record<string, string>) {
    const device = await apple.device();
    const { body } = await request(server()).post('/v1/attest/challenge').set(auth).expect(200);
    await request(server())
      .post('/v1/attest/keys')
      .set(auth)
      .send({
        keyId: device.keyId,
        attestation: (await device.attest(body.challenge)).toString('base64'),
        challenge: body.challenge,
      })
      .expect(204);
    return device;
  }

  /** A signed request, the way the app sends it: the assertion covers method, path and the body bytes. */
  function signed(
    auth: Record<string, string>,
    device: Awaited<ReturnType<typeof apple.device>>,
    path: string,
    payload: object,
    at?: number,
  ) {
    const body = Buffer.from(JSON.stringify(payload));
    const assertion = device.assert(requestClientData('POST', path, body), at);
    return (
      request(server())
        .post(path)
        .set(auth)
        .set('Content-Type', 'application/json')
        .set('X-App-Attest-Key-Id', device.keyId)
        .set('X-App-Attest-Assertion', assertion.toString('base64'))
        // The same bytes that were signed (a Buffer would be re-serialised).
        .send(body.toString())
    );
  }

  describe('enforced', () => {
    beforeEach(() => boot('enforce'));

    it('lets an attested device tell a dream, and refuses everything else', async () => {
      const { auth } = await signedInUser(app);
      const device = await attestedDevice(auth);
      expect(
        (await prisma.appAttestKey.findUniqueOrThrow({ where: { keyId: device.keyId } }))
          .environment,
      ).toBe('development');

      await signed(auth, device, '/v1/dreams', {
        clientId: 'client-att-1',
        text: 'A signed dream.',
      }).expect(201);

      // No assertion at all (a script with a stolen token).
      const bare = await request(server())
        .post('/v1/dreams')
        .set(auth)
        .send({ clientId: 'client-att-2', text: 'Unsigned.' });
      expect(bare.status).toBe(403);
      expect(bare.body.error.code).toBe('ATTESTATION_REQUIRED');
      // A replay of an old counter.
      await signed(
        auth,
        device,
        '/v1/dreams',
        { clientId: 'client-att-3', text: 'Replayed.' },
        1,
      ).expect(403);
      // An assertion made for another body.
      const body = Buffer.from(JSON.stringify({ clientId: 'client-att-4', text: 'Original.' }));
      await request(server())
        .post('/v1/dreams')
        .set(auth)
        .set('Content-Type', 'application/json')
        .set('X-App-Attest-Key-Id', device.keyId)
        .set(
          'X-App-Attest-Assertion',
          device.assert(requestClientData('POST', '/v1/dreams', body)).toString('base64'),
        )
        .send(JSON.stringify({ clientId: 'client-att-4', text: 'Tampered.' }))
        .expect(403);
      // Someone else's key.
      const other = await signedInUser(app);
      await signed(other.auth, device, '/v1/dreams', {
        clientId: 'client-att-5',
        text: 'Borrowed key.',
      }).expect(403);
      // Uncostly routes need nothing.
      await request(server()).get('/v1/dreams').set(auth).expect(200);
    });

    it('a challenge works once, for the user who asked', async () => {
      const anna = await signedInUser(app);
      const bob = await signedInUser(app);
      const device = await apple.device();
      const { body } = await request(server())
        .post('/v1/attest/challenge')
        .set(anna.auth)
        .expect(200);
      const attestation = (await device.attest(body.challenge)).toString('base64');
      await request(server())
        .post('/v1/attest/keys')
        .set(bob.auth)
        .send({ keyId: device.keyId, attestation, challenge: body.challenge })
        .expect(403);
      // Bob's attempt used it up.
      await request(server())
        .post('/v1/attest/keys')
        .set(anna.auth)
        .send({ keyId: device.keyId, attestation, challenge: body.challenge })
        .expect(403);
    });
  });

  it('log mode: an unattested request goes through (the first week)', async () => {
    await boot('log');
    const { auth } = await signedInUser(app);
    await request(server())
      .post('/v1/dreams')
      .set(auth)
      .send({ clientId: 'client-log-1', text: 'Unsigned.' })
      .expect(201);
  });
});
