import type { INestApplication } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ALERTER } from '../src/monitoring/alerter';
import { BACKUP_LAST_KEY, HealthMonitorService } from '../src/monitoring/health-monitor.service';
import { RedisService } from '../src/redis/redis.service';
import { createTestApp, fakeQueue } from './app';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();

/** Queues whose finished jobs the test sets (the recorder has none). */
function queuesWith(jobs: Record<string, { failed: number[]; completed: number[] }>) {
  const q = fakeQueue();
  return Object.assign(q, {
    getQueue: (name: string) => ({
      getJobs: async ([state]: ['failed' | 'completed']) =>
        (jobs[name]?.[state] ?? []).map((finishedOn) => ({ finishedOn })),
    }),
  });
}

describe('health monitor', () => {
  let app: INestApplication;
  let sent: string[];

  async function boot(jobs: Record<string, { failed: number[]; completed: number[] }> = {}) {
    sent = [];
    app = await createTestApp({
      real: true,
      queue: queuesWith(jobs),
      overrides: [[ALERTER, { send: async (message: string) => void sent.push(message) }]],
    });
  }
  beforeEach(() => Promise.all([resetDatabase(prisma), resetRedis()]));
  afterEach(() => app.close());

  it('an LLM outage raises an alert within one check, once an hour', async () => {
    await boot();
    const now = Date.now();
    // kie.ai failing for the last 10 minutes; the fallback answered, so no dream failed.
    for (let i = 0; i < 8; i++)
      await prisma.aiUsage.create({
        data: {
          kind: 'interpret',
          provider: i < 6 ? 'kie' : 'google',
          model: 'm',
          latencyMs: 25_000,
          success: i >= 6,
          errorCode: i < 6 ? 'timeout' : null,
          createdAt: new Date(now - i * 60_000),
        },
      });
    const monitor = app.get(HealthMonitorService);
    const alerts = await monitor.run();
    expect(alerts.map((a) => a.key)).toEqual(['provider:kie']);
    expect(sent).toEqual([expect.stringContaining('AI provider kie: 6 of 6 calls failed')]);

    await monitor.run();
    expect(sent).toHaveLength(1);
  });

  it('counts failed jobs of the window only', async () => {
    const now = Date.now();
    const recent = (n: number) => Array.from({ length: n }, () => now - 60_000);
    const old = (n: number) => Array.from({ length: n }, () => now - 3_600_000);
    await boot({ interpret: { failed: [...recent(3), ...old(20)], completed: recent(7) } });
    const metrics = await app.get(HealthMonitorService).metrics();
    expect(metrics.queues.find((q) => q.queue === 'interpret')).toEqual({
      queue: 'interpret',
      failed: 3,
      completed: 7,
    });
    await app.get(HealthMonitorService).run();
    expect(sent).toEqual([expect.stringContaining('Queue interpret: 3 of 10 jobs failed')]);
  });

  it('measures interpretation p95 and the day’s spend', async () => {
    await boot();
    const user = await prisma.user.create({ data: {} });
    for (let i = 0; i < 10; i++) {
      const dream = await prisma.dream.create({
        data: { userId: user.id, clientId: `m-${i}`, text: 'x' },
      });
      await prisma.interpretation.create({
        data: {
          dreamId: dream.id,
          schemaVersion: 1,
          promptVersion: 'interpret/v1',
          provider: 'kie',
          model: 'm',
          content: {},
          latencyMs: (i + 1) * 1000,
        },
      });
    }
    await prisma.aiUsage.create({
      data: {
        kind: 'image',
        provider: 'kie',
        model: 'img',
        costUsd: 1.25,
        latencyMs: 1,
        success: true,
      },
    });
    // Rows are stamped by Postgres's clock, the window ends at Node's: in Docker
    // the two differ by a millisecond or more, and a row written just now can
    // land after `now`. Measure a little later.
    const metrics = await app.get(HealthMonitorService).metrics(new Date(Date.now() + 5_000));
    expect(metrics.interpretations).toBe(10);
    expect(metrics.interpretP95Ms).toBeGreaterThanOrEqual(9500);
    expect(metrics.costTodayUsd).toBeCloseTo(1.25);
  });

  it('reads the last backup that deploy/backup.sh recorded, and alerts when it is stale', async () => {
    await boot();
    const monitor = app.get(HealthMonitorService);
    // As on a server (ALERT_BACKUP_MAX_AGE_H=26); the test env keeps it off.
    const thresholds = monitor.thresholds();
    vi.spyOn(monitor, 'thresholds').mockReturnValue({ ...thresholds, backupMaxAgeH: 26 });
    expect((await monitor.metrics()).backupAgeH).toBeNull();

    const now = new Date('2026-09-25T04:00:00Z');
    const redis = app.get(RedisService).client;
    await redis.set(BACKUP_LAST_KEY, String(now.getTime() - 3 * 3_600_000));
    expect((await monitor.metrics(now)).backupAgeH).toBeCloseTo(3);
    expect(await monitor.run(now)).toEqual([]);

    await redis.set(BACKUP_LAST_KEY, String(now.getTime() - 30 * 3_600_000));
    expect((await monitor.run(now)).map((a) => a.key)).toEqual(['backup:stale']);
    expect(sent).toEqual([expect.stringContaining('30 h old')]);
  });
});
