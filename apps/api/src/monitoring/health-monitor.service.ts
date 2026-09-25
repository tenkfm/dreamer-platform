import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { AiCostService } from '../ai/ai-cost.service';
import { AppConfigService } from '../config/app-config.service';
import { PrismaService } from '../prisma/prisma.service';
import { ALL_QUEUES, QUEUE } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import { RedisService } from '../redis/redis.service';
import { ALERTER, type Alerter } from './alerter';
import { evaluate, type Alert, type HealthMetrics, type HealthThresholds } from './health-rules';

export const MONITOR_JOB = 'monitor';
/** Written by deploy/backup.sh after a verified dump: epoch ms. */
export const BACKUP_LAST_KEY = 'backup:last';
const EVERY_MS = 5 * 60_000;
/** An alert that keeps firing is repeated at most this often. */
const REPEAT_AFTER_SEC = 3600;

/**
 * The health check (BE-09.3): every 5 minutes the worker measures the last
 * ALERT_WINDOW_MIN minutes - failed jobs per queue, failing AI providers,
 * interpretation p95, the day's AI spend, the age of the last backup - and
 * alerts past the thresholds.
 * A broken LLM shows up as failing provider calls within minutes, before
 * users see failed dreams.
 */
@Injectable()
export class HealthMonitorService implements OnModuleInit {
  constructor(
    private readonly queue: QueueService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly cost: AiCostService,
    private readonly config: AppConfigService,
    @Inject(ALERTER) private readonly alerter: Alerter,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.queue.runsWorkers) return;
    this.queue.registerWorker(QUEUE.MONITOR, () => this.run());
    await this.queue.schedule(QUEUE.MONITOR, MONITOR_JOB, EVERY_MS);
  }

  thresholds(): HealthThresholds {
    return {
      failedShare: this.config.get('ALERT_FAILED_SHARE'),
      minJobs: this.config.get('ALERT_MIN_JOBS'),
      providerFailedShare: this.config.get('ALERT_PROVIDER_FAILED_SHARE'),
      p95InterpretMs: this.config.get('ALERT_P95_INTERPRET_MS'),
      dailyCostUsd: this.config.get('ALERT_DAILY_COST_USD'),
      backupMaxAgeH: this.config.get('ALERT_BACKUP_MAX_AGE_H'),
    };
  }

  async metrics(now = new Date()): Promise<HealthMetrics> {
    const windowMin = this.config.get('ALERT_WINDOW_MIN');
    const since = now.getTime() - windowMin * 60_000;

    const queues = await Promise.all(
      ALL_QUEUES.map(async (name) => {
        const q = this.queue.getQueue(name);
        const [failed, completed] = await Promise.all([
          q.getJobs(['failed'], 0, 999),
          q.getJobs(['completed'], 0, 999),
        ]);
        const recent = (jobs: typeof failed) =>
          jobs.filter((j) => (j?.finishedOn ?? 0) >= since).length;
        return { queue: name, failed: recent(failed), completed: recent(completed) };
      }),
    );

    const providers = await this.prisma.$queryRaw<
      Array<{ provider: string; calls: bigint; failed: bigint }>
    >`
      SELECT "provider", count(*) AS calls, count(*) FILTER (WHERE NOT "success") AS failed
        FROM "ai_usage" WHERE "createdAt" >= ${new Date(since)} AND "kind" <> 'eval'
       GROUP BY "provider"`;

    const [latency] = await this.prisma.$queryRaw<Array<{ p95: number | null; n: bigint }>>`
      SELECT percentile_cont(0.95) WITHIN GROUP (ORDER BY "latencyMs") AS p95, count(*) AS n
        FROM "interpretations" WHERE "createdAt" >= ${new Date(since)} AND "latencyMs" IS NOT NULL`;

    const dayStart = new Date(now);
    dayStart.setUTCHours(0, 0, 0, 0);
    const today = await this.cost.summary({ from: dayStart, to: now });
    const lastBackup = Number(await this.redis.client.get(BACKUP_LAST_KEY));

    return {
      windowMin,
      queues,
      providers: providers.map((p) => ({
        provider: p.provider,
        calls: Number(p.calls),
        failed: Number(p.failed),
      })),
      interpretP95Ms:
        latency?.p95 === null || latency?.p95 === undefined
          ? null
          : Math.round(Number(latency.p95)),
      interpretations: Number(latency?.n ?? 0),
      costTodayUsd: today.costUsd,
      backupAgeH: lastBackup > 0 ? (now.getTime() - lastBackup) / 3_600_000 : null,
    };
  }

  /** One check: measure, compare, alert (each problem at most once an hour). */
  async run(now = new Date()): Promise<Alert[]> {
    const alerts = evaluate(await this.metrics(now), this.thresholds());
    for (const alert of alerts) {
      const fresh = await this.redis.client.set(
        `alert:sent:${alert.key}`,
        '1',
        'EX',
        REPEAT_AFTER_SEC,
        'NX',
      );
      if (fresh === 'OK') await this.alerter.send(alert.message);
    }
    return alerts;
  }
}
