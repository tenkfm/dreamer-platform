/*
  What the health check measures and when it alerts - pure, so the rules are
  tested without queues or clocks.
*/

export interface HealthMetrics {
  windowMin: number;
  queues: Array<{ queue: string; completed: number; failed: number }>;
  providers: Array<{ provider: string; calls: number; failed: number }>;
  /** p95 of the interpretations written in the window, null without any. */
  interpretP95Ms: number | null;
  interpretations: number;
  costTodayUsd: number;
  /** Hours since the last successful nightly backup, null when none is recorded. */
  backupAgeH: number | null;
}

export interface HealthThresholds {
  failedShare: number;
  minJobs: number;
  providerFailedShare: number;
  p95InterpretMs: number;
  /** 0 = off. */
  dailyCostUsd: number;
  /** 0 = off (development); a stage with backups sets it just above a day. */
  backupMaxAgeH: number;
}

export interface Alert {
  /** One alert per key per hour. */
  key: string;
  message: string;
}

const pct = (share: number) => `${Math.round(share * 100)}%`;

export function evaluate(m: HealthMetrics, t: HealthThresholds): Alert[] {
  const alerts: Alert[] = [];
  for (const q of m.queues) {
    const total = q.completed + q.failed;
    if (total >= t.minJobs && q.failed / total > t.failedShare)
      alerts.push({
        key: `queue:${q.queue}`,
        message: `Queue ${q.queue}: ${q.failed} of ${total} jobs failed in ${m.windowMin} min (${pct(q.failed / total)}, threshold ${pct(t.failedShare)}).`,
      });
  }
  for (const p of m.providers) {
    if (p.calls >= t.minJobs && p.failed / p.calls > t.providerFailedShare)
      alerts.push({
        key: `provider:${p.provider}`,
        message: `AI provider ${p.provider}: ${p.failed} of ${p.calls} calls failed in ${m.windowMin} min (${pct(p.failed / p.calls)}). Users may be on the fallback.`,
      });
  }
  if (
    m.interpretP95Ms !== null &&
    m.interpretations >= t.minJobs &&
    m.interpretP95Ms > t.p95InterpretMs
  )
    alerts.push({
      key: 'latency:interpret',
      message: `Interpretations are slow: p95 ${(m.interpretP95Ms / 1000).toFixed(1)} s over ${m.interpretations} in ${m.windowMin} min (threshold ${(t.p95InterpretMs / 1000).toFixed(0)} s).`,
    });
  if (t.dailyCostUsd > 0 && m.costTodayUsd > t.dailyCostUsd)
    alerts.push({
      key: 'cost:day',
      message: `AI spend today is $${m.costTodayUsd.toFixed(2)}, over the $${t.dailyCostUsd.toFixed(2)} threshold.`,
    });
  if (t.backupMaxAgeH > 0 && (m.backupAgeH === null || m.backupAgeH > t.backupMaxAgeH))
    alerts.push({
      key: 'backup:stale',
      message:
        m.backupAgeH === null
          ? 'No database backup is recorded on this stage. Check the nightly deploy/backup.sh cron.'
          : `The last database backup is ${Math.floor(m.backupAgeH)} h old (threshold ${t.backupMaxAgeH} h). Check the nightly deploy/backup.sh cron.`,
    });
  return alerts;
}
