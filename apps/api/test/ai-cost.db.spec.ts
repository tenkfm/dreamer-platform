import { beforeEach, describe, expect, it } from 'vitest';
import { AiCostService } from '../src/ai/ai-cost.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import { resetDatabase, testPrisma } from './database';

const prisma = testPrisma();
const service = new AiCostService(prisma as unknown as PrismaService);
const may = (day: number, hour = 12) => new Date(Date.UTC(2026, 4, day, hour));
const period = { from: may(1, 0), to: may(31, 0) };

async function user(status?: 'active' | 'trialing' | 'cancelled' | 'expired', expiresAt?: Date) {
  return prisma.user.create({
    data: {
      profile: { create: {} },
      ...(status ? { subscription: { create: { status, expiresAt } } } : {}),
    },
  });
}

async function dream(userId: string, clientId: string) {
  return prisma.dream.create({ data: { userId, clientId, text: 'x' } });
}

function usage(data: {
  userId: string | null;
  dreamId?: string;
  kind?: 'interpret' | 'image' | 'eval';
  cost: number;
  success?: boolean;
  at?: Date;
}) {
  return prisma.aiUsage.create({
    data: {
      userId: data.userId,
      dreamId: data.dreamId ?? null,
      kind: data.kind ?? 'interpret',
      provider: 'kie',
      model: 'm',
      costUsd: data.cost,
      latencyMs: 1000,
      success: data.success ?? true,
      createdAt: data.at ?? may(10),
    },
  });
}

describe('AiCostService', () => {
  beforeEach(() => resetDatabase(prisma));

  it('aggregates cost per user, per day and per paying user', async () => {
    const payer = await user('active');
    const trial = await user('trialing');
    const lapsed = await user('cancelled', may(1)); // cancelled and already expired - not paying
    const free = await user();
    const d1 = await dream(payer.id, 'a');
    const d2 = await dream(payer.id, 'b');
    const d3 = await dream(trial.id, 'c');

    // The payer: a failed attempt and its retry on one dream, a second dream, an image.
    await usage({ userId: payer.id, dreamId: d1.id, cost: 0.001, success: false });
    await usage({ userId: payer.id, dreamId: d1.id, cost: 0.002 });
    await usage({ userId: payer.id, dreamId: d2.id, cost: 0.002, at: may(11) });
    await usage({ userId: payer.id, dreamId: d2.id, kind: 'image', cost: 0.04, at: may(11) });
    await usage({ userId: trial.id, dreamId: d3.id, cost: 0.003 });
    await usage({ userId: free.id, cost: 0.01, at: may(12) });
    // Deleted account's calls stay in the totals, without a user.
    await usage({ userId: null, cost: 0.005 });
    // Outside the period.
    await usage({ userId: lapsed.id, cost: 1, at: new Date(Date.UTC(2026, 3, 30)) });

    const perUser = await service.perUser(period);
    expect(perUser[0]).toMatchObject({
      userId: payer.id,
      calls: 4,
      failedCalls: 1,
      interpretations: 2,
      subscription: 'active',
    });
    expect(perUser[0]!.costUsd).toBeCloseTo(0.045);
    expect(perUser.map((r) => r.userId)).toContain(null);
    expect(perUser.find((r) => r.userId === free.id)?.subscription).toBe('none');
    expect(perUser.find((r) => r.userId === lapsed.id)).toBeUndefined();

    const perDay = await service.perDay(period);
    expect(perDay.find((r) => r.day === '2026-05-11' && r.kind === 'image')).toMatchObject({
      calls: 1,
    });
    expect(perDay.find((r) => r.day === '2026-05-10' && r.kind === 'interpret')).toMatchObject({
      calls: 4,
      failedCalls: 1,
    });

    const summary = await service.summary(period);
    expect(summary).toMatchObject({ calls: 7, users: 3, interpretations: 3, payingUsers: 1 });
    expect(summary.costUsd).toBeCloseTo(0.063);
    expect(summary.costPerPayingUser).toBeCloseTo(0.063);
    expect(summary.costPerInterpretation).toBeCloseTo(0.021);
  });

  it('answers zeros for an empty period', async () => {
    expect(await service.summary(period)).toEqual({
      costUsd: 0,
      calls: 0,
      users: 0,
      interpretations: 0,
      costPerInterpretation: 0,
      payingUsers: 0,
      costPerPayingUser: 0,
    });
  });
});
