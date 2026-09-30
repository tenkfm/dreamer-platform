import { Controller, Get, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RevenueCatClient } from '../src/integrations/revenuecat.client';
import { RequiresPremium } from '../src/subscriptions/requires-premium';
import { createTestApp } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';
import { rcEvent, WEBHOOK_AUTH } from './revenuecat';

const prisma = testPrisma();

@Controller('test-premium')
class PremiumProbeController {
  @Get()
  @RequiresPremium()
  get() {
    return { ok: true };
  }
}

const inAWeek = () => Date.now() + 7 * 86_400_000;
/** A RevenueCat API v2 customer right after a trial purchase (the client's shape). */
const trialCustomer = () => ({
  subscriptions: [
    {
      status: 'trialing',
      auto_renewal_status: 'will_renew',
      gives_access: true,
      current_period_ends_at: inAWeek(),
      store: 'app_store',
      environment: 'sandbox',
      product_id: 'prod-yearly',
      entitlements: { items: [{ lookup_key: 'premium' }] },
      productStoreId: 'dreamer.yearly',
    },
  ],
  activeEntitlements: [{ lookupKey: 'premium', expiresAt: inAWeek() }],
});
const noPremium = () => ({ subscriptions: [], activeEntitlements: [] });

describe('Premium access', () => {
  let app: INestApplication;
  let revenueCat: { configured: boolean; getCustomer: ReturnType<typeof vi.fn> };

  async function boot(configured: boolean, answer: () => unknown = () => null) {
    revenueCat = { configured, getCustomer: vi.fn(async () => answer()) };
    app = await createTestApp({
      real: true,
      controllers: [PremiumProbeController],
      overrides: [[RevenueCatClient, revenueCat]],
    });
  }
  beforeEach(() => Promise.all([resetDatabase(prisma), resetRedis()]));
  afterEach(() => app?.close());

  const createDream = (auth: Record<string, string>, clientId = 'client-p1') =>
    request(app.getHttpServer())
      .post('/v1/dreams')
      .set(auth)
      .send({ clientId, text: 'A lighthouse blinking in fog.' });

  it('without a subscription: 402 PREMIUM_REQUIRED, and GET /v1/subscription says none', async () => {
    await boot(false);
    const { auth } = await signedInUser(app, { premium: false });
    const res = await createDream(auth).expect(402);
    expect(res.body.error.code).toBe('PREMIUM_REQUIRED');
    await request(app.getHttpServer()).get('/v1/test-premium').set(auth).expect(402);
    const sub = await request(app.getHttpServer()).get('/v1/subscription').set(auth).expect(200);
    expect(sub.body).toEqual({
      status: 'none',
      isPremium: false,
      plan: null,
      store: null,
      expiresAt: null,
      willRenew: false,
      freeInterpretationsLeft: 0,
      paywallVariant: 'hard',
    });
  });

  it('with a subscription in the table: no call to RevenueCat', async () => {
    await boot(true);
    const { auth } = await signedInUser(app);
    await request(app.getHttpServer()).get('/v1/test-premium').set(auth).expect(200);
    await createDream(auth).expect(201);
    expect(revenueCat.getCustomer).not.toHaveBeenCalled();
  });

  it('right after a purchase, before the webhook: RevenueCat is asked and the answer kept', async () => {
    await boot(true, trialCustomer);
    const { user, auth } = await signedInUser(app, { premium: false });

    const sub = await request(app.getHttpServer()).get('/v1/subscription').set(auth).expect(200);
    expect(sub.body).toMatchObject({
      status: 'trialing',
      isPremium: true,
      plan: 'yearly',
      store: 'appStore',
    });
    await createDream(auth).expect(201);
    expect(await prisma.subscription.findUnique({ where: { userId: user.id } })).toMatchObject({
      status: 'trialing',
      environment: 'SANDBOX',
      lastEventAt: null,
    });
    // The first answer is stored; nothing asks RevenueCat again.
    expect(revenueCat.getCustomer).toHaveBeenCalledTimes(1);

    // The webhook that follows still applies.
    await request(app.getHttpServer())
      .post('/v1/webhooks/revenuecat')
      .set(WEBHOOK_AUTH)
      .send({ event: rcEvent('INITIAL_PURCHASE', user.id, { period_type: 'TRIAL' }) })
      .expect(200, { outcome: 'applied' });
  });

  it('a "no" from RevenueCat is cached for 60 s too', async () => {
    await boot(true, noPremium);
    const { auth } = await signedInUser(app, { premium: false });
    await createDream(auth, 'client-a').expect(402);
    await createDream(auth, 'client-b').expect(402);
    await request(app.getHttpServer()).get('/v1/subscription').set(auth).expect(200);
    expect(revenueCat.getCustomer).toHaveBeenCalledTimes(1);
  });

  it('RevenueCat down: the table decides (402), nothing cached, the next request asks again', async () => {
    await boot(true, () => {
      throw new Error('HTTP 503');
    });
    const { auth } = await signedInUser(app, { premium: false });
    await createDream(auth, 'client-a').expect(402);
    await createDream(auth, 'client-b').expect(402);
    expect(revenueCat.getCustomer).toHaveBeenCalledTimes(2);
  });

  it('a webhook drops the cached answer: an expiry takes premium away at once', async () => {
    await boot(true, trialCustomer);
    const { user, auth } = await signedInUser(app, { premium: false });
    await createDream(auth, 'client-a').expect(201);
    await request(app.getHttpServer())
      .post('/v1/webhooks/revenuecat')
      .set(WEBHOOK_AUTH)
      .send({ event: rcEvent('EXPIRATION', user.id) })
      .expect(200);
    revenueCat.getCustomer.mockImplementation(async () => noPremium());
    await createDream(auth, 'client-b').expect(402);
  });
});
