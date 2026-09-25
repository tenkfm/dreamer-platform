import { Injectable, OnModuleInit } from '@nestjs/common';
import type { Job } from 'bullmq';
import { KIE_POLL_JOB, KieTasksService, type KiePollJob } from '../ai/kie/kie-tasks.service';
import type { FollowUpJobs } from '../interpretation/interpretation.service';
import { QUEUE } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import {
  DreamImageService,
  IMAGE_REGENERATE_JOB,
  type RegenerateImageJob,
} from './dream-image.service';

/** Consumes the dream-image queue: new generations and the kie.ai status checks. */
@Injectable()
export class DreamImageProcessor implements OnModuleInit {
  constructor(
    private readonly queue: QueueService,
    private readonly images: DreamImageService,
    private readonly kie: KieTasksService,
  ) {}

  onModuleInit(): void {
    this.queue.registerWorker(QUEUE.DREAM_IMAGE, (job) => this.handle(job));
  }

  handle(job: Job): Promise<void> {
    const finalAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
    if (job.name === KIE_POLL_JOB) return this.kie.poll((job.data as KiePollJob).taskId);
    if (job.name === IMAGE_REGENERATE_JOB)
      return this.images.start((job.data as RegenerateImageJob).imageId, finalAttempt);
    return this.images.generate((job.data as FollowUpJobs['image']).dreamId, finalAttempt);
  }
}
