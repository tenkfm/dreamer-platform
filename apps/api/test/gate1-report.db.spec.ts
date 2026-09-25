import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Gate1ReportService } from '../src/acquisition/gate1-report.service';
import { AnalyticsService } from '../src/analytics/analytics.service';
import { createTestApp } from './app';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();
const DAY = 86_400_000;
const NOW = new Date('2026-10-20T12:00:00Z');
const period = { from: new Date('2026-10-01T00:00:00Z'), to: new Date('2026-10-15T00:00:00Z') };

describe('Gate 1 report', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp({ real: true });
  });
  afterAll(() => app.close());
  beforeEach(() => Promise.all([resetDatabase(prisma), resetRedis()]));

  async function user(
    at: string,
    variant: 'hard' | 'oneFree',
    opts: { dreamsAfterDays?: number[]; paying?: boolean } = {},
  ) {
    const created = new Date(at);
    const u = await prisma.user.create({
      data: {
        createdAt: created,
        abVariant: variant,
        ...(opts.paying
          ? {
              subscription: {
                create: { status: 'active', expiresAt: new Date(NOW.getTime() + 300 * DAY) },
              },
            }
          : {}),
      },
    });
    for (const [i, d] of (opts.dreamsAfterDays ?? []).entries())
      await prisma.dream.create({
        data: {
          userId: u.id,
          clientId: `g1-${i}`,
          text: 'x',
          createdAt: new Date(created.getTime() + d * DAY + 3_600_000),
        },
      });
    return u;
  }
  const event = (userId: string, type: string, at: string, payload: Record<string, unknown>) =>
    prisma.revenueCatEvent.create({
      data: {
        id: `${type}-${userId}-${at}`,
        type,
        appUserId: userId,
        userId,
        environment: 'PRODUCTION',
        eventAt: new Date(at),
        outcome: 'applied',
        payload: { type, ...payload },
      },
    });

  it('counts the funnel, D1/D7, spend, CAC and estimated revenue of the period', async () => {
    const a = await user('2026-10-02T10:00:00Z', 'hard', {
      dreamsAfterDays: [0, 1, 7],
      paying: true,
    });
    const b = await user('2026-10-03T10:00:00Z', 'oneFree', { dreamsAfterDays: [0] });
    await user('2026-10-04T10:00:00Z', 'hard');
    await user('2026-09-20T10:00:00Z', 'hard', { paying: true }); // before the period
    await event(a.id, 'INITIAL_PURCHASE', '2026-10-02T11:00:00Z', {
      period_type: 'TRIAL',
      product_id: 'dreamer.yearly',
    });
    await event(a.id, 'RENEWAL', '2026-10-09T11:00:00Z', {
      period_type: 'NORMAL',
      product_id: 'dreamer.yearly',
      is_trial_conversion: true,
    });
    await event(b.id, 'INITIAL_PURCHASE', '2026-10-05T11:00:00Z', {
      period_type: 'NORMAL',
      product_id: 'dreamer.weekly',
    });

    const report = app.get(Gate1ReportService);
    await report.importAdSpend([
      {
        date: '2026-10-02',
        network: 'meta',
        campaign: 'US',
        creative: '',
        spendUsd: 60,
        installs: 20,
      },
      {
        date: '2026-10-03',
        network: 'tiktok',
        campaign: 'UK',
        creative: '',
        spendUsd: 40,
        installs: null,
      },
      {
        date: '2026-10-20',
        network: 'meta',
        campaign: 'US',
        creative: '',
        spendUsd: 999,
        installs: null,
      },
    ]);
    // A re-import of a day replaces it.
    await report.importAdSpend([
      {
        date: '2026-10-02',
        network: 'meta',
        campaign: 'US',
        creative: '',
        spendUsd: 60,
        installs: 21,
      },
    ]);

    const r = await report.report(period, NOW);
    expect(r).toMatchObject({
      signUps: 3,
      signUpsByVariant: { hard: 2, oneFree: 1 },
      activated: 2,
      trialsStarted: 1,
      directPurchases: 1,
      trialConversions: 1,
      trialToPaid: 1,
      newPayers: 1,
      payingNow: 2,
      adSpendUsd: 100,
      adSpendByNetwork: { meta: 60, tiktok: 40 },
      cacPerPayer: 100,
      estimatedRevenueUsd: 46.98, // one yearly conversion + one weekly purchase, at list price
    });
    expect(r.d1).toBeCloseTo(1 / 3);
    expect(r.d7).toBeCloseTo(1 / 3);
  });

  it('sends imported spend to PostHog on the day it was spent, when asked', async () => {
    const sent: Array<{ event: string; props: Record<string, unknown>; at?: Date }> = [];
    app
      .get(AnalyticsService)
      .use({ capture: (_id, event, props, at) => sent.push({ event, props, at }) });
    await app.get(Gate1ReportService).importAdSpend(
      [
        {
          date: '2026-10-02',
          network: 'meta',
          campaign: 'US',
          creative: 'v3',
          spendUsd: 12.5,
          installs: 4,
        },
      ],
      {
        toPostHog: true,
      },
    );
    expect(sent).toEqual([
      {
        event: 'ad_spend_recorded',
        props: {
          network: 'meta',
          campaign: 'US',
          creative: 'v3',
          spendUsd: 12.5,
          date: '2026-10-02',
        },
        at: new Date('2026-10-02T12:00:00Z'),
      },
    ]);
  });
});
