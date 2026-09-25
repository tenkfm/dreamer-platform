import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnalyticsService } from '../src/analytics/analytics.service';
import { createTestApp } from './app';
import { resetDatabase, testPrisma } from './database';
import { rcEvent, trial, WEBHOOK_AUTH } from './revenuecat';

const prisma = testPrisma();

describe('POST /v1/webhooks/revenuecat', () => {
  let app: INestApplication;
  let captured: Array<{ id: string; event: string; props: Record<string, unknown> }>;
  beforeEach(async () => {
    await resetDatabase(prisma);
    app = await createTestApp({ real: true });
    captured = [];
    app
      .get(AnalyticsService)
      .use({ capture: (id, event, props) => captured.push({ id, event, props }) });
  });
  afterEach(() => app.close());

  const send = (event: object, auth: Record<string, string> = WEBHOOK_AUTH) =>
    request(app.getHttpServer())
      .post('/v1/webhooks/revenuecat')
      .set(auth)
      .send({ api_version: '1.0', event });
  const user = () => prisma.user.create({ data: { profile: { create: {} } } });
  const subscription = (userId: string) => prisma.subscription.findUnique({ where: { userId } });

  it('refuses a delivery without the configured Authorization, before reading it', async () => {
    const { id } = await user();
    await send(trial(id), {}).expect(401);
    const res = await send(trial(id), { Authorization: 'Bearer wrong' }).expect(401);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
    expect(await prisma.revenueCatEvent.count()).toBe(0);
  });

  it('refuses a malformed body with 400', async () => {
    await send({ type: 'INITIAL_PURCHASE' }).expect(400);
  });

  it('a purchase gives premium, journaled without the subscriber attributes', async () => {
    const { id } = await user();
    const event = {
      ...trial(id),
      subscriber_attributes: { $email: { value: 'anna@example.com', updated_at_ms: 1 } },
    };
    const res = await send(event).expect(200);
    expect(res.body).toEqual({ outcome: 'applied' });
    expect(await subscription(id)).toMatchObject({
      status: 'trialing',
      plan: 'yearly',
      store: 'appStore',
      willRenew: true,
      environment: 'SANDBOX',
    });
    const journal = await prisma.revenueCatEvent.findUniqueOrThrow({ where: { id: event.id } });
    expect(journal).toMatchObject({ type: 'INITIAL_PURCHASE', userId: id, outcome: 'applied' });
    expect(JSON.stringify(journal.payload)).not.toContain('anna@example.com');
    expect(captured).toEqual([
      {
        id,
        event: 'subscription_changed',
        props: {
          status: 'trialing',
          plan: 'yearly',
          store: 'appStore',
          rcEvent: 'INITIAL_PURCHASE',
          isTrial: true,
        },
      },
    ]);
  });

  it('a redelivery changes nothing', async () => {
    const { id } = await user();
    const purchase = trial(id);
    await send(purchase).expect(200);
    await send(rcEvent('EXPIRATION', id, { at: 10 })).expect(200);
    const res = await send(purchase).expect(200);
    expect(res.body).toEqual({ outcome: 'duplicate' });
    expect((await subscription(id))?.status).toBe('expired');
    expect(await prisma.revenueCatEvent.count()).toBe(2);
  });

  it('the same event delivered twice at once is applied once', async () => {
    const { id } = await user();
    const purchase = trial(id);
    const outcomes = (await Promise.all([send(purchase), send(purchase)])).map(
      (r) => r.body.outcome,
    );
    expect(outcomes.sort()).toEqual(['applied', 'duplicate']);
    expect(captured).toHaveLength(1);
  });

  it('an out-of-order event is journaled as stale and changes nothing', async () => {
    const { id } = await user();
    await send(rcEvent('EXPIRATION', id, { at: 10 })).expect(200);
    const res = await send(rcEvent('RENEWAL', id, { at: 5 })).expect(200);
    expect(res.body).toEqual({ outcome: 'stale' });
    expect((await subscription(id))?.status).toBe('expired');
  });

  it('purchase, renewal, cancellation, refund: access follows each step', async () => {
    const { id } = await user();
    await send(trial(id)).expect(200);
    await send(rcEvent('RENEWAL', id, { at: 1, is_trial_conversion: true })).expect(200);
    expect((await subscription(id))?.status).toBe('active');
    await send(rcEvent('CANCELLATION', id, { at: 2, cancel_reason: 'UNSUBSCRIBE' })).expect(200);
    expect(await subscription(id)).toMatchObject({ status: 'cancelled', willRenew: false });
    await send(rcEvent('CANCELLATION', id, { at: 3, cancel_reason: 'CUSTOMER_SUPPORT' })).expect(
      200,
    );
    expect((await subscription(id))?.status).toBe('expired');
  });

  it('answers 200 for a user it does not know (anonymous id or deleted account)', async () => {
    const anonymous = await send(trial('$RCAnonymousID:8a1b2c3d4e5f')).expect(200);
    expect(anonymous.body).toEqual({ outcome: 'unknown_user' });
    const deleted = await send(trial('0d3c7a9e-1f2b-4c5d-8e6f-7a8b9c0d1e2f')).expect(200);
    expect(deleted.body).toEqual({ outcome: 'unknown_user' });
    expect(await prisma.subscription.count()).toBe(0);
  });

  it('resolves the user through the aliases when the app user id is anonymous', async () => {
    const { id } = await user();
    await send({ ...trial('$RCAnonymousID:8a1b'), aliases: ['$RCAnonymousID:8a1b', id] }).expect(
      200,
    );
    expect((await subscription(id))?.status).toBe('trialing');
  });

  it('journals the ignored types (TEST, PRODUCT_CHANGE) without touching the subscription', async () => {
    const { id } = await user();
    await send(trial(id)).expect(200);
    for (const type of ['TEST', 'PRODUCT_CHANGE']) {
      const res = await send(rcEvent(type, id, { at: 1, new_product_id: 'dreamer.weekly' })).expect(
        200,
      );
      expect(res.body).toEqual({ outcome: 'ignored' });
    }
    expect((await subscription(id))?.plan).toBe('yearly');
  });

  it('TRANSFER moves the subscription to the new account', async () => {
    const [from, to] = [await user(), await user()];
    await send(trial(from.id)).expect(200);
    const res = await send(
      rcEvent('TRANSFER', to.id, { at: 5, transferred_from: [from.id], transferred_to: [to.id] }),
    ).expect(200);
    expect(res.body).toEqual({ outcome: 'applied' });
    expect((await subscription(from.id))?.status).toBe('none');
    expect(await subscription(to.id)).toMatchObject({ status: 'trialing', plan: 'yearly' });
  });

  it('deleting the account deletes its journal', async () => {
    const { id } = await user();
    await send(trial(id)).expect(200);
    await prisma.user.delete({ where: { id } });
    expect(await prisma.revenueCatEvent.count()).toBe(0);
  });
});
