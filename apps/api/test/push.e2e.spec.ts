import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnalyticsService } from '../src/analytics/analytics.service';
import {
  APNS_SENDER,
  type ApnsMessage,
  type ApnsResult,
  type ApnsSender,
} from '../src/push/apns.client';
import { PushService } from '../src/push/push.service';
import { createTestApp } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();
const TOKEN_A = 'a1'.repeat(32);
const TOKEN_B = 'b2'.repeat(32);

/** An APNs that answers per token as the test says. */
function fakeApns(answers: Record<string, ApnsResult> = {}) {
  const sent: ApnsMessage[] = [];
  const sender: ApnsSender & { sent: ApnsMessage[] } = {
    mock: false,
    sent,
    async send(message) {
      sent.push(message);
      return answers[message.token] ?? 'sent';
    },
    async close() {},
  };
  return sender;
}

describe('devices and push', () => {
  let app: INestApplication;
  let apns: ReturnType<typeof fakeApns>;
  let events: Array<{ event: string; props: Record<string, unknown> }>;

  async function boot(answers: Record<string, ApnsResult> = {}) {
    apns = fakeApns(answers);
    app = await createTestApp({ real: true, overrides: [[APNS_SENDER, apns]] });
    events = [];
    app
      .get(AnalyticsService)
      .use({ capture: (_id, event, props) => events.push({ event, props }) });
  }
  beforeEach(() => Promise.all([resetDatabase(prisma), resetRedis()]));
  afterEach(() => app.close());

  const register = (auth: Record<string, string>, token: string, environment = 'production') =>
    request(app.getHttpServer()).post('/v1/devices').set(auth).send({ token, environment });

  it('registers a device, refreshes it, moves it to whoever signs in on it, unregisters it', async () => {
    await boot();
    const anna = await signedInUser(app);
    await register(anna.auth, TOKEN_A.toUpperCase(), 'sandbox').expect(204);
    await register(anna.auth, TOKEN_A, 'sandbox').expect(204);
    expect(await prisma.deviceToken.findMany()).toMatchObject([
      { userId: anna.user.id, token: TOKEN_A, environment: 'sandbox' },
    ]);

    const bob = await signedInUser(app);
    await register(bob.auth, TOKEN_A).expect(204);
    expect(await prisma.deviceToken.findMany()).toMatchObject([
      { userId: bob.user.id, environment: 'production' },
    ]);

    // Anna can no longer remove Bob's device; Bob can.
    await request(app.getHttpServer())
      .delete('/v1/devices')
      .set(anna.auth)
      .send({ token: TOKEN_A })
      .expect(204);
    expect(await prisma.deviceToken.count()).toBe(1);
    await request(app.getHttpServer())
      .delete('/v1/devices')
      .set(bob.auth)
      .send({ token: TOKEN_A })
      .expect(204);
    expect(await prisma.deviceToken.count()).toBe(0);

    await register(bob.auth, 'not-hex').expect(400);
    await register(bob.auth, TOKEN_A, 'staging').expect(400);
  });

  it('sends a generic alert to every device of the user, collapsed per dream', async () => {
    await boot();
    const { user, auth } = await signedInUser(app);
    await register(auth, TOKEN_A).expect(204);
    await register(auth, TOKEN_B, 'sandbox').expect(204);
    const push = app.get(PushService);

    await push.send({ userId: user.id, dreamId: 'dream-1', type: 'interpretation_ready' });
    expect(apns.sent).toHaveLength(2);
    expect(apns.sent.map((m) => m.environment).sort()).toEqual(['production', 'sandbox']);
    expect(apns.sent[0]).toMatchObject({
      collapseId: 'dream-dream-1',
      payload: {
        aps: {
          alert: { title: 'Your dream is ready', body: 'Tap to read what it means.' },
          sound: 'default',
        },
        dreamId: 'dream-1',
        type: 'interpretation_ready',
      },
    });
    await push.send({ userId: user.id, dreamId: 'dream-1', type: 'video_ready' });
    expect(apns.sent.at(-1)).toMatchObject({
      collapseId: 'dream-dream-1',
      payload: {
        aps: { alert: { title: 'Your dream video is ready', body: 'Tap to watch it.' } },
        type: 'video_ready',
      },
    });
    expect(events.filter((e) => e.event === 'push_sent')).toHaveLength(2);
  });

  it('the "ready" push opens the interpretation in the main lens; a crisis dream stays generic', async () => {
    await boot();
    const { user, auth } = await signedInUser(app);
    await register(auth, TOKEN_A).expect(204);
    await prisma.profile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, preferredLens: 'spiritual' },
      update: { preferredLens: 'spiritual' },
    });
    const spiritual =
      'Stairs that never end often speak of a path still unfolding. Each step you take in the dream is a quiet promise to yourself, even when the top stays out of sight and the house keeps growing around you.';
    const dream = async (safetyFlag: boolean) =>
      prisma.dream.create({
        data: {
          userId: user.id,
          clientId: `push-${Math.random()}`,
          text: 'x',
          status: 'ready',
          interpretation: {
            create: {
              schemaVersion: 1,
              promptVersion: 'v1',
              provider: 'mock',
              model: 'mock',
              safetyFlag,
              content: {
                lenses: { psychology: 'Psychology reading.', spiritual, dreamBook: 'Dream book.' },
                forYou: 'What are you climbing toward?',
                imagePrompt: 'stairs',
              },
            },
          },
        },
      });
    const push = app.get(PushService);

    const calm = await dream(false);
    await push.send({ userId: user.id, dreamId: calm.id, type: 'interpretation_ready' });
    const body = (apns.sent.at(-1)!.payload as { aps: { alert: { title: string; body: string } } })
      .aps.alert;
    expect(body.title).toBe('Your dream is ready');
    expect(
      body.body.startsWith('Stairs that never end often speak of a path still unfolding.'),
    ).toBe(true);
    expect(body.body.endsWith('…')).toBe(true);
    expect(body.body.length).toBeLessThanOrEqual(141);

    const crisis = await dream(true);
    await push.send({ userId: user.id, dreamId: crisis.id, type: 'interpretation_ready' });
    expect(apns.sent.at(-1)).toMatchObject({
      payload: { aps: { alert: { body: 'Tap to read what it means.' } } },
    });
  });

  it('drops tokens APNs calls dead, and asks the queue to retry when APNs says later', async () => {
    await boot({ [TOKEN_A]: 'invalid_token', [TOKEN_B]: 'retry' });
    const { user, auth } = await signedInUser(app);
    await register(auth, TOKEN_A).expect(204);
    await register(auth, TOKEN_B).expect(204);

    await expect(
      app.get(PushService).send({ userId: user.id, dreamId: 'd', type: 'interpretation_ready' }),
    ).rejects.toThrow(/try again/);
    expect((await prisma.deviceToken.findMany()).map((d) => d.token)).toEqual([TOKEN_B]);
    expect(events.find((e) => e.event === 'push_sent')).toBeUndefined();
  });

  it('does nothing for a user without devices', async () => {
    await boot();
    const { user } = await signedInUser(app);
    await app
      .get(PushService)
      .send({ userId: user.id, dreamId: 'd', type: 'interpretation_ready' });
    expect(apns.sent).toHaveLength(0);
  });
});
