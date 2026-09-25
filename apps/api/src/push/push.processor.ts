import { Injectable, OnModuleInit } from '@nestjs/common';
import { QUEUE } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import { PushService, type PushJob } from './push.service';

/** Consumes the push queue (five tries with backoff: a late push is still useful for minutes). */
@Injectable()
export class PushProcessor implements OnModuleInit {
  constructor(
    private readonly queue: QueueService,
    private readonly push: PushService,
  ) {}

  onModuleInit(): void {
    this.queue.registerWorker<PushJob>(QUEUE.PUSH, (job) => this.push.send(job.data));
  }
}
