import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { Job } from 'bullmq';
import { QUEUE } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import {
  ACCOUNT_DELETION_JOB,
  AccountDeletionService,
  type AccountDeletionJob,
} from './account-deletion.service';

/** Consumes the cleanup queue (worker process only). */
@Injectable()
export class CleanupProcessor implements OnModuleInit {
  private readonly logger = new Logger(CleanupProcessor.name);

  constructor(
    private readonly queue: QueueService,
    private readonly deletions: AccountDeletionService,
  ) {}

  onModuleInit(): void {
    this.queue.registerWorker(QUEUE.CLEANUP, (job) => this.handle(job));
  }

  async handle(job: Job): Promise<unknown> {
    switch (job.name) {
      case ACCOUNT_DELETION_JOB:
        return this.deletions.runCleanup(job.data as AccountDeletionJob);
      default:
        this.logger.warn(`Unknown cleanup job "${job.name}" ignored`);
        return null;
    }
  }
}
