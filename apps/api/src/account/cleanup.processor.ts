import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import type { Job } from 'bullmq';
import { QUEUE } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import {
  DELETE_PREFIX_JOB,
  OBJECT_STORAGE,
  type DeletePrefixJob,
  type ObjectStorage,
} from '../storage/object-storage';
import {
  ACCOUNT_DELETION_JOB,
  AccountDeletionService,
  type AccountDeletionJob,
} from './account-deletion.service';
import { RETENTION_JOB, RetentionService } from './retention.service';

/** Consumes the cleanup queue (worker process only). */
@Injectable()
export class CleanupProcessor implements OnModuleInit {
  private readonly logger = new Logger(CleanupProcessor.name);

  constructor(
    private readonly queue: QueueService,
    private readonly deletions: AccountDeletionService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
    private readonly retention: RetentionService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.queue.registerWorker(QUEUE.CLEANUP, (job) => this.handle(job))) return;
    await this.queue.schedule(QUEUE.CLEANUP, RETENTION_JOB, 24 * 3600_000);
  }

  async handle(job: Job): Promise<unknown> {
    switch (job.name) {
      case ACCOUNT_DELETION_JOB:
        return this.deletions.runCleanup(job.data as AccountDeletionJob);
      case RETENTION_JOB:
        return this.retention.sweep();
      case DELETE_PREFIX_JOB: {
        const { prefix } = job.data as DeletePrefixJob;
        // Only ever a user's own folder: a bad job must not empty the bucket.
        if (!/^users\/[0-9a-f-]{36}\/.+/.test(prefix))
          throw new Error(`Refusing to delete prefix "${prefix}"`);
        return this.storage.deletePrefix(prefix);
      }
      default:
        this.logger.warn(`Unknown cleanup job "${job.name}" ignored`);
        return null;
    }
  }
}
