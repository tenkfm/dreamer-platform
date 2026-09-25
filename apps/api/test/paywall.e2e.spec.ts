import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AiLimitsService } from '../src/ai/limits/ai-limits.service';
import { AnalyticsService } from '../src/analytics/analytics.service';
import { AccountsService } from '../src/auth/accounts.service';
import { assignPaywallVariant } from '../src/subscriptions/paywall.service';
import { createTestApp } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();

describe('assignPaywallVariant', () => {
  it('puts the configured share into oneFree', () => {
    expect(assignPaywallVariant(0, 0)).toBe('hard');
    expect(assignPaywallVariant(100, 0.999)).toBe('oneFree');
    expect(assignPaywallVariant(50, 0.49)).toBe('oneFree');
    expect(assignPaywallVariant(50, 0.5)).toBe('hard');
  });
});

describe('Paywall experiment and free tier', () => {
  let app: INestApplication;
  let events: Array<{ event: string; props: Record<string, unknown> }>;
  let people: Array<{ id: string; props: Record<string, unknown> }>;
  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    app = await createTestApp({ real: true });
    events = [];
    people = [];
    app.get(AnalyticsService).use({
      capture: (_id, event, props) => events.push({ event, props }),
      identify: (id, props) => people.push({ id, props }),
    });
  });
  afterEach(() => app.close());

  const server = () => app.getHttpServer();
  const createDream = (auth: Record<string, string>, clientId: string) =>
    request(server())
      .post('/v1/dreams')
      .set(auth)
      .send({ clientId, text: 'An owl on my windowsill.' });
  const freeUser = async (variant: 'hard' | 'oneFree' | null) => {
    const session = await signedInUser(app, { premium: false });
    await prisma.user.update({ where: { id: session.user.id }, data: { abVariant: variant } });
    return session;
  };

  it('sign-up assigns the variant (config: 0% oneFree -> hard) and sends it', async () => {
    const accounts = app.get(AccountsService);
    const { user, isNew } = await accounts.findOrCreateByEmail('new@example.com');
    expect(user.abVariant).toBe('hard');
    accounts.trackSignIn(user, isNew, 'email');
    expect(events).toContainEqual({
      event: 'user_signed_up',
      props: { method: 'email', paywallVariant: 'hard' },
    });
    expect(people).toContainEqual({ id: user.id, props: { paywall_variant: 'hard' } });
  });

  it('hard: the paywall comes before the first interpretation', async () => {
    const { auth } = await freeUser('hard');
    const sub = await request(server()).get('/v1/subscription').set(auth).expect(200);
    expect(sub.body).toMatchObject({
      isPremium: false,
      freeInterpretationsLeft: 0,
      paywallVariant: 'hard',
    });
    const res = await createDream(auth, 'client-h1').expect(402);
    expect(res.body.error).toMatchObject({
      code: 'PREMIUM_REQUIRED',
      details: { paywallVariant: 'hard', freeInterpretationsLeft: 0 },
    });
    // Nothing was free to begin with - not a "limit reached".
    expect(events.find((e) => e.event === 'limit_reached')).toBeUndefined();
  });

  it('oneFree: one interpretation, then the paywall', async () => {
    const { user, auth } = await freeUser('oneFree');
    expect(
      (await request(server()).get('/v1/subscription').set(auth)).body.freeInterpretationsLeft,
    ).toBe(1);

    await createDream(auth, 'client-f1').expect(201);
    expect(events.find((e) => e.event === 'dream_created')?.props).toMatchObject({
      free: true,
      paywallVariant: 'oneFree',
    });
    expect(
      (await request(server()).get('/v1/subscription').set(auth)).body.freeInterpretationsLeft,
    ).toBe(0);
    // The app retrying the same POST gets its dream, not the paywall.
    await createDream(auth, 'client-f1').expect(200);

    const res = await createDream(auth, 'client-f2').expect(402);
    expect(res.body.error.details).toEqual({
      paywallVariant: 'oneFree',
      freeInterpretationsLeft: 0,
    });
    expect(events).toContainEqual({
      event: 'limit_reached',
      props: { limit: 'free_interpretation', paywallVariant: 'oneFree' },
    });
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).freeInterpretationsUsed,
    ).toBe(1);
  });

  it('oneFree: two dreams sent at once cannot both take the free one', async () => {
    const { auth } = await freeUser('oneFree');
    const statuses = (
      await Promise.all([createDream(auth, 'client-c1'), createDream(auth, 'client-c2')])
    )
      .map((r) => r.status)
      .sort();
    expect(statuses).toEqual([201, 402]);
  });

  it('the free interpretation is given back when the daily limit refuses the dream', async () => {
    const { user, auth } = await freeUser('oneFree');
    const limits = app.get(AiLimitsService);
    for (let i = 0; i < limits.max('interpretations_per_day'); i++)
      await limits.consume(user.id, 'interpretations_per_day');
    await createDream(auth, 'client-l1').expect(429);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).freeInterpretationsUsed,
    ).toBe(0);
  });

  it('an account from before the experiment gets its variant once, on first use', async () => {
    const { user, auth } = await freeUser(null);
    const first = await request(server()).get('/v1/subscription').set(auth).expect(200);
    expect(first.body.paywallVariant).toBe('hard');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).abVariant).toBe(
      'hard',
    );
    expect(people).toEqual([{ id: user.id, props: { paywall_variant: 'hard' } }]);
  });

  it('premium users never spend the free interpretation', async () => {
    const { user, auth } = await signedInUser(app);
    await prisma.user.update({ where: { id: user.id }, data: { abVariant: 'oneFree' } });
    await createDream(auth, 'client-p1').expect(201);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).freeInterpretationsUsed,
    ).toBe(0);
    expect(events.find((e) => e.event === 'dream_created')?.props).toMatchObject({ free: false });
  });
});
