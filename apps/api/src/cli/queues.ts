import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { ALL_QUEUES, type QueueName } from '../queue/queue.constants';

/**
 * The queues at a glance, for the incident runbook (docs/runbook.md). Compiled
 * into the image, so on a server:
 *
 *   docker exec dreamer-prod-worker node dist/cli/queues.js                  # counts
 *   docker exec dreamer-prod-worker node dist/cli/queues.js failed interpret # the last failures
 *   docker exec dreamer-prod-worker node dist/cli/queues.js retry interpret  # retry them
 *   docker exec dreamer-prod-worker node dist/cli/queues.js clean tts        # or drop them
 *
 * No Nest, no database: only Redis, so it works while the API is down.
 * Prints ids, job names and the first line of a failure - never job data.
 */

export interface QueueCounts {
  queue: QueueName;
  waiting: number;
  active: number;
  delayed: number;
  failed: number;
  paused: boolean;
  /** Age of the oldest waiting job - a stuck queue shows here first. */
  oldestWaitingSec: number | null;
}

type Connection = Redis;

const open = (name: QueueName, connection: Connection, prefix: string) =>
  new Queue(name, { connection, prefix });

export async function queueCounts(
  connection: Connection,
  prefix: string,
  now = Date.now(),
): Promise<QueueCounts[]> {
  return Promise.all(
    ALL_QUEUES.map(async (name) => {
      const queue = open(name, connection, prefix);
      const counts = await queue.getJobCounts('waiting', 'active', 'delayed', 'failed');
      // Both ends of the list: which end is oldest is BullMQ's detail, not ours.
      const ends = [
        ...(await queue.getJobs(['waiting'], 0, 0)),
        ...(await queue.getJobs(['waiting'], -1, -1)),
      ];
      const oldest = ends.sort((a, b) => a.timestamp - b.timestamp)[0];
      return {
        queue: name,
        waiting: counts.waiting ?? 0,
        active: counts.active ?? 0,
        delayed: counts.delayed ?? 0,
        failed: counts.failed ?? 0,
        paused: await queue.isPaused(),
        oldestWaitingSec: oldest ? Math.round((now - oldest.timestamp) / 1000) : null,
      };
    }),
  );
}

export async function failedJobs(
  connection: Connection,
  prefix: string,
  name: QueueName,
  limit = 20,
): Promise<Array<{ id: string; name: string; attempts: number; at: string; reason: string }>> {
  const jobs = await open(name, connection, prefix).getFailed(0, limit - 1);
  return jobs.map((job) => ({
    id: job.id ?? '',
    name: job.name,
    attempts: job.attemptsMade,
    at: new Date(job.finishedOn ?? job.timestamp).toISOString(),
    // One line (Prisma's start with an empty one): enough to recognise the
    // failure, too short to carry content.
    reason: ((job.failedReason ?? '').split('\n').find((l) => l.trim()) ?? '').trim().slice(0, 160),
  }));
}

export async function retryFailed(
  connection: Connection,
  prefix: string,
  name: QueueName,
): Promise<number> {
  const queue = open(name, connection, prefix);
  const jobs = await queue.getFailed(0, 999);
  for (const job of jobs) await job.retry('failed');
  return jobs.length;
}

/** Drops the failed jobs of a queue - after reading them, when retrying makes no sense. */
export async function cleanFailed(
  connection: Connection,
  prefix: string,
  name: QueueName,
): Promise<number> {
  return (await open(name, connection, prefix).clean(0, 10_000, 'failed')).length;
}

function queueArg(value: string | undefined): QueueName {
  if (!value || !(ALL_QUEUES as string[]).includes(value))
    throw new Error(`Name a queue: ${ALL_QUEUES.join(', ')}`);
  return value as QueueName;
}

async function main(): Promise<void> {
  const [command = 'counts', arg] = process.argv.slice(2);
  const connection = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
    maxRetriesPerRequest: null,
  });
  const prefix = process.env.QUEUE_PREFIX ?? 'dreamer';
  try {
    if (command === 'counts') console.table(await queueCounts(connection, prefix));
    else if (command === 'failed')
      console.table(await failedJobs(connection, prefix, queueArg(arg)));
    else if (command === 'retry')
      console.log(`Retried ${await retryFailed(connection, prefix, queueArg(arg))} jobs`);
    else if (command === 'clean')
      console.log(`Dropped ${await cleanFailed(connection, prefix, queueArg(arg))} failed jobs`);
    else throw new Error('Commands: counts | failed <queue> | retry <queue> | clean <queue>');
  } finally {
    await connection.quit();
  }
}

if (require.main === module)
  main().catch((error: Error) => {
    console.error(error.message);
    process.exit(1);
  });
