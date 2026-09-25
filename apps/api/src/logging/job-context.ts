import { AsyncLocalStorage } from 'node:async_hooks';

/** The job a log line was written in - only ids, never job data (it carries dream texts). */
export interface JobContext {
  queue: string;
  jobName: string;
  jobId: string;
  attempt: number;
}

/**
 * Set by QueueService around every job; the logger's mixin adds it to each
 * line, so a worker's logs can be followed per job the way requests are by id.
 */
export const jobContext = new AsyncLocalStorage<JobContext>();
