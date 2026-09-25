import { Injectable, OnModuleInit } from '@nestjs/common';
import type { Job } from 'bullmq';
import type { InterpretJob } from '../dreams/dreams.service';
import { QUEUE } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import { InterpretationService } from './interpretation.service';

/** Consumes the interpret queue (worker process only). */
@Injectable()
export class InterpretationProcessor implements OnModuleInit {
  constructor(
    private readonly queue: QueueService,
    private readonly interpretation: InterpretationService,
  ) {}

  onModuleInit(): void {
    this.queue.registerWorker<InterpretJob>(QUEUE.INTERPRET, (job) => this.handle(job));
  }

  handle(job: Job<InterpretJob>): Promise<void> {
    // attemptsMade counts the attempts already failed before this one.
    const finalAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
    return this.interpretation.run(job.data.dreamId, finalAttempt);
  }
}
