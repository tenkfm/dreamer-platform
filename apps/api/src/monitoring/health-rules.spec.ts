import { describe, expect, it } from 'vitest';
import { evaluate, type HealthMetrics, type HealthThresholds } from './health-rules';

const t: HealthThresholds = {
  failedShare: 0.05,
  minJobs: 5,
  providerFailedShare: 0.2,
  p95InterpretMs: 30_000,
  dailyCostUsd: 0,
  backupMaxAgeH: 26,
};
const healthy: HealthMetrics = {
  windowMin: 15,
  queues: [{ queue: 'interpret', completed: 40, failed: 1 }],
  providers: [{ provider: 'kie', calls: 40, failed: 2 }],
  interpretP95Ms: 9000,
  interpretations: 40,
  costTodayUsd: 12.5,
  backupAgeH: 5,
};

describe('health rules', () => {
  it('stays quiet when things are fine', () => {
    expect(evaluate(healthy, t)).toEqual([]);
  });

  it('flags a queue failing more than the share, with enough jobs to tell', () => {
    const alerts = evaluate(
      { ...healthy, queues: [{ queue: 'interpret', completed: 8, failed: 2 }] },
      t,
    );
    expect(alerts).toEqual([
      {
        key: 'queue:interpret',
        message: expect.stringContaining('2 of 10 jobs failed in 15 min (20%'),
      },
    ]);
    expect(
      evaluate({ ...healthy, queues: [{ queue: 'interpret', completed: 1, failed: 2 }] }, t),
    ).toEqual([]);
  });

  it('flags a failing provider even when the fallback keeps users unaware', () => {
    const alerts = evaluate(
      { ...healthy, providers: [{ provider: 'kie', calls: 10, failed: 7 }] },
      t,
    );
    expect(alerts.map((a) => a.key)).toEqual(['provider:kie']);
  });

  it('flags slow interpretations and, when set, a costly day', () => {
    const slow = evaluate({ ...healthy, interpretP95Ms: 42_000 }, t);
    expect(slow[0]).toMatchObject({
      key: 'latency:interpret',
      message: expect.stringContaining('p95 42.0 s'),
    });
    expect(evaluate({ ...healthy, costTodayUsd: 999 }, t)).toEqual([]);
    expect(
      evaluate({ ...healthy, costTodayUsd: 60 }, { ...t, dailyCostUsd: 50 }).map((a) => a.key),
    ).toEqual(['cost:day']);
  });

  it('flags a missing or stale backup, unless the check is off', () => {
    expect(evaluate({ ...healthy, backupAgeH: 30 }, t)).toEqual([
      { key: 'backup:stale', message: expect.stringContaining('30 h old (threshold 26 h)') },
    ]);
    expect(evaluate({ ...healthy, backupAgeH: null }, t)).toEqual([
      { key: 'backup:stale', message: expect.stringContaining('No database backup is recorded') },
    ]);
    expect(evaluate({ ...healthy, backupAgeH: null }, { ...t, backupMaxAgeH: 0 })).toEqual([]);
  });
});
