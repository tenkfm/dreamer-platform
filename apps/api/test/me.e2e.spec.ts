import type { INestApplication } from '@nestjs/common';
import { ProfileSchema } from '@dreamer/shared';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';

describe('/v1/me', () => {
  let app: INestApplication;
  const prisma = testPrisma();

  beforeEach(async () => {
    await resetDatabase(prisma);
    app = await createTestApp({ real: true });
  });
  afterEach(() => app.close());

  it('returns the profile in the contract shape with the defaults', async () => {
    const { auth, user } = await signedInUser(app, { email: 'anna@example.com', name: 'Anna' });
    const res = await request(app.getHttpServer()).get('/v1/me').set(auth).expect(200);
    expect(ProfileSchema.parse(res.body)).toEqual({
      id: user.id,
      email: 'anna@example.com',
      name: 'Anna',
      goal: null,
      preferredLens: 'psychology',
      reminder: { enabled: true, time: '07:30' },
      timezone: 'UTC',
      nightMode: true,
      voice: 'clint',
      createdAt: user.createdAt.toISOString(),
    });
  });

  it('saves the quiz answers in one request after sign-in', async () => {
    const { auth } = await signedInUser(app);
    const res = await request(app.getHttpServer())
      .patch('/v1/me')
      .set(auth)
      .send({ goal: 'recurring', preferredLens: 'dreamBook', timezone: 'America/New_York' })
      .expect(200);
    expect(res.body).toMatchObject({
      goal: 'recurring',
      preferredLens: 'dreamBook',
      timezone: 'America/New_York',
    });
  });

  it('updates the reminder partially', async () => {
    const { auth } = await signedInUser(app);
    const res = await request(app.getHttpServer())
      .patch('/v1/me')
      .set(auth)
      .send({ reminder: { time: '06:45' } })
      .expect(200);
    expect(res.body.reminder).toEqual({ enabled: true, time: '06:45' });
    const off = await request(app.getHttpServer())
      .patch('/v1/me')
      .set(auth)
      .send({ reminder: { enabled: false } })
      .expect(200);
    expect(off.body.reminder).toEqual({ enabled: false, time: '06:45' });
  });

  it('rejects an unknown time zone, a bad time and an empty patch', async () => {
    const { auth } = await signedInUser(app);
    const server = app.getHttpServer();
    expect(
      (
        await request(server)
          .patch('/v1/me')
          .set(auth)
          .send({ timezone: 'Mars/Olympus' })
          .expect(400)
      ).body.error.code,
    ).toBe('VALIDATION_FAILED');
    await request(server)
      .patch('/v1/me')
      .set(auth)
      .send({ reminder: { time: '25:00' } })
      .expect(400);
    await request(server).patch('/v1/me').set(auth).send({}).expect(400);
  });

  it('clears the name with null', async () => {
    const { auth } = await signedInUser(app, { name: 'Anna' });
    const res = await request(app.getHttpServer())
      .patch('/v1/me')
      .set(auth)
      .send({ name: null })
      .expect(200);
    expect(res.body.name).toBeNull();
  });
});
