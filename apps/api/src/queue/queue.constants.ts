import type { JobsOptions, WorkerOptions } from 'bullmq';

/**
 * Every background job runs in one of these queues. The HTTP layer only
 * enqueues and reads status - it never awaits a provider.
 */
export const QUEUE = {
  /** LLM interpretation of a dream: analysis steps 0-4, then image and voice. */
  INTERPRET: 'interpret',
  /** Dream image through kie.ai (task + callback + polling fallback). */
  DREAM_IMAGE: 'dream-image',
  /** 9:16 share card rendered to PNG. */
  SHARE_CARD: 'share-card',
  /** Voice-over of a lens through ElevenLabs (kie.ai). */
  TTS: 'tts',
  /** The dream video (image + voice-over + captions) burned with ffmpeg. */
  DREAM_VIDEO: 'dream-video',
  /** APNs notifications. */
  PUSH: 'push',
  /** Periodic housekeeping: expired tokens, orphaned files, retention. */
  CLEANUP: 'cleanup',
  /** The health check every 5 minutes (alerts). */
  MONITOR: 'monitor',
} as const;

export type QueueName = (typeof QUEUE)[keyof typeof QUEUE];

/**
 * A job id from its parts: "interpret.<dream>.1". BullMQ refuses custom ids
 * with ":" (its own separator in Redis keys) - QueueService.add checks it.
 */
export const jobId = (...parts: Array<string | number>) => parts.join('.');
export const ALL_QUEUES = Object.values(QUEUE) as QueueName[];

/**
 * Retries with backoff: a provider's 429 or a network blip must not lose a
 * user's dream. Completed jobs are kept briefly for debugging, failed ones a
 * week (enough to see a pattern, not a data store).
 */
export const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 2000 },
  removeOnComplete: { age: 3600, count: 1000 },
  removeOnFail: { age: 7 * 24 * 3600 },
};

/** Per-queue overrides of the defaults above. */
export const JOB_OPTIONS: Partial<Record<QueueName, JobsOptions>> = {
  // Two tries only: the user is watching the Analysis screen; the job itself
  // falls back to a second LLM provider inside one attempt.
  [QUEUE.INTERPRET]: { attempts: 2, backoff: { type: 'fixed', delay: 1000 } },
  // A push that fails five times is not going to arrive in time to matter.
  [QUEUE.PUSH]: { attempts: 5, backoff: { type: 'exponential', delay: 5000 } },
  [QUEUE.CLEANUP]: { attempts: 1 },
  // The next check comes in 5 minutes anyway.
  [QUEUE.MONITOR]: { attempts: 1 },
};

/**
 * How many jobs of each queue one worker runs at once. Most of them wait on a
 * provider, so the ceiling is about sockets and provider limits, not CPU - the
 * share card is the exception (a headless browser render).
 */
export const WORKER_OPTIONS: Partial<Record<QueueName, Partial<WorkerOptions>>> = {
  // Waiting on the LLM, not the CPU: BE-11.3 measured 50 at once without a hitch.
  [QUEUE.INTERPRET]: { concurrency: 50 },
  [QUEUE.DREAM_IMAGE]: { concurrency: 10 },
  [QUEUE.TTS]: { concurrency: 10 },
  [QUEUE.SHARE_CARD]: { concurrency: 2 },
  // ffmpeg takes the CPU: one render at a time per worker.
  [QUEUE.DREAM_VIDEO]: { concurrency: 1 },
  [QUEUE.PUSH]: { concurrency: 20 },
  [QUEUE.CLEANUP]: { concurrency: 1 },
  [QUEUE.MONITOR]: { concurrency: 1 },
};

/** How long shutdown waits for running jobs before giving up (Docker stops after 30 s). */
export const SHUTDOWN_GRACE_MS = 25_000;
