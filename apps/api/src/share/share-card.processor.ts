import { Injectable, OnModuleInit } from '@nestjs/common';
import { QUEUE } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import { ShareCardService, type ShareCardJob } from './share-card.service';

/** Consumes the share-card queue (worker process; two renders at a time). */
@Injectable()
export class ShareCardProcessor implements OnModuleInit {
  constructor(
    private readonly queue: QueueService,
    private readonly cards: ShareCardService,
  ) {}

  onModuleInit(): void {
    this.queue.registerWorker<ShareCardJob>(QUEUE.SHARE_CARD, (job) =>
      this.cards.render(job.data.userId, job.data.dreamId),
    );
  }
}
