import { Injectable, OnModuleInit } from '@nestjs/common';
import { QUEUE } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import { DreamVideoService, type DreamVideoJob } from './dream-video.service';

/** Consumes the dream-video queue (worker process; one ffmpeg at a time). */
@Injectable()
export class DreamVideoProcessor implements OnModuleInit {
  constructor(
    private readonly queue: QueueService,
    private readonly videos: DreamVideoService,
  ) {}

  onModuleInit(): void {
    this.queue.registerWorker<DreamVideoJob>(QUEUE.DREAM_VIDEO, (job) =>
      this.videos.render(job.data.dreamId, job.attemptsMade + 1 >= (job.opts.attempts ?? 1)),
    );
  }
}
