import { Injectable, OnModuleInit } from '@nestjs/common';
import type { Job } from 'bullmq';
import { KIE_POLL_JOB, KieTasksService, type KiePollJob } from '../ai/kie/kie-tasks.service';
import { AppException } from '../common/errors/app-exception';
import type { FollowUpJobs } from '../interpretation/interpretation.service';
import { QUEUE } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import { DreamAudioService } from './dream-audio.service';

/** Consumes the tts queue: voicing a lens, and the kie.ai status checks. */
@Injectable()
export class TtsProcessor implements OnModuleInit {
  constructor(
    private readonly queue: QueueService,
    private readonly audio: DreamAudioService,
    private readonly kie: KieTasksService,
  ) {}

  onModuleInit(): void {
    this.queue.registerWorker(QUEUE.TTS, (job) => this.handle(job));
  }

  async handle(job: Job): Promise<void> {
    if (job.name === KIE_POLL_JOB) return this.kie.poll((job.data as KiePollJob).taskId);
    const { dreamId, lens } = job.data as FollowUpJobs['tts'];
    const finalAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
    try {
      await this.audio.prepare(dreamId, lens, finalAttempt);
    } catch (error) {
      // Deleted or no longer voiceable meanwhile: nothing to retry.
      if (error instanceof AppException) return;
      throw error;
    }
  }
}
