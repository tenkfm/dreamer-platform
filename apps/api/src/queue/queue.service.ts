import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Queue, Worker, type Job, type JobsOptions, type Processor } from 'bullmq';
import { AppConfigService } from '../config/app-config.service';
import { RedisService } from '../redis/redis.service';
import {
  ALL_QUEUES,
  DEFAULT_JOB_OPTIONS,
  JOB_OPTIONS,
  SHUTDOWN_GRACE_MS,
  WORKER_OPTIONS,
  type QueueName,
} from './queue.constants';

/**
 * Creates the queues and hosts the workers. Feature modules enqueue with
 * `add()` and register their processor with `registerWorker()` in onModuleInit.
 */
@Injectable()
export class QueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly queues = new Map<QueueName, Queue>();
  private readonly workers = new Map<QueueName, Worker>();

  constructor(
    private readonly redis: RedisService,
    private readonly config: AppConfigService,
  ) {}

  onModuleInit(): void {
    for (const name of ALL_QUEUES) this.getQueue(name);
  }

  getQueue(name: QueueName): Queue {
    let queue = this.queues.get(name);
    if (!queue) {
      queue = new Queue(name, {
        connection: this.redis.createConnection(),
        prefix: this.config.get('QUEUE_PREFIX'),
        defaultJobOptions: { ...DEFAULT_JOB_OPTIONS, ...JOB_OPTIONS[name] },
      });
      this.queues.set(name, queue);
    }
    return queue;
  }

  /** Enqueue. `jobId` makes it idempotent: the same id twice is one job. */
  add<T>(
    name: QueueName,
    jobName: string,
    data: T,
    options: Pick<JobsOptions, 'jobId' | 'delay' | 'attempts' | 'backoff' | 'priority'> = {},
  ): Promise<Job<T>> {
    return this.getQueue(name).add(jobName, data, options);
  }

  /** Whether this process consumes queues, or only enqueues (the api container). */
  get runsWorkers(): boolean {
    return this.config.get('RUN_WORKERS');
  }

  /**
   * Starts consuming a queue - unless this process only enqueues, in which
   * case it returns null and does nothing. Same image, two jobs.
   */
  registerWorker<T = unknown, R = unknown>(
    name: QueueName,
    processor: Processor<T, R>,
  ): Worker<T, R> | null {
    if (!this.runsWorkers) return null;
    if (this.workers.has(name))
      throw new Error(`A worker is already registered for queue "${name}"`);
    const worker = new Worker<T, R>(name, processor, {
      connection: this.redis.createConnection(),
      prefix: this.config.get('QUEUE_PREFIX'),
      ...WORKER_OPTIONS[name],
    });
    // Only ids and messages: job data carries dream texts, which never reach logs.
    worker.on('failed', (job, error) =>
      this.logger.error(
        `[${name}] job ${job?.id} failed (attempt ${job?.attemptsMade}): ${error.message}`,
      ),
    );
    worker.on('error', (error) => this.logger.error(`[${name}] worker error: ${error.message}`));
    this.workers.set(name, worker as unknown as Worker);
    this.logger.log(`Worker started for "${name}"`);
    return worker;
  }

  async counts(name: QueueName) {
    return this.getQueue(name).getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed');
  }

  /**
   * Graceful stop: workers stop taking jobs and wait for the running ones, so
   * a deploy never cuts an interpretation in half. A job still running after
   * the grace period is left to BullMQ's stalled-job recovery, which hands it
   * to the next worker - late, but not lost.
   *
   * onModuleDestroy, not onApplicationShutdown: Nest runs every
   * onModuleDestroy before any onApplicationShutdown, and Redis closes its
   * connections in the latter - so the workers finish while Redis is still there.
   */
  async onModuleDestroy(): Promise<void> {
    const closing = Promise.allSettled([...this.workers.values()].map((worker) => worker.close()));
    const grace = new Promise((resolve) => setTimeout(resolve, SHUTDOWN_GRACE_MS).unref());
    await Promise.race([closing, grace]);
    await Promise.allSettled([...this.queues.values()].map((queue) => queue.close()));
  }
}
