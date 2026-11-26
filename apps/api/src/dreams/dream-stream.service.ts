import { Injectable, Logger } from '@nestjs/common';
import type { DreamEvent } from '@dreamer/shared';
import type { Response } from 'express';
import { DreamEventsService } from './dream-events.service';
import { DreamsService } from './dreams.service';

const HEARTBEAT_MS = 15_000;
/** Past this the app continues with /status - no connection lives forever. */
export const STREAM_MAX_MS = 120_000;

/**
 * GET /v1/dreams/:id/events - the Analysis screen live: `step`, `text`
 * (main lens as written), then `ready`, `error` or `questions` (BE-17: answer
 * them, then open the stream again), and the stream ends.
 *
 * It subscribes before it reads the dream, so no event can fall between the
 * snapshot and the subscription; a dream already finished answers at once.
 */
@Injectable()
export class DreamStreamService {
  private readonly logger = new Logger(DreamStreamService.name);

  constructor(
    private readonly dreams: DreamsService,
    private readonly events: DreamEventsService,
  ) {}

  async open(userId: string, dreamId: string, res: Response): Promise<void> {
    // Ownership first (404 as JSON, before any stream headers go out).
    await this.dreams.status(userId, dreamId);

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    // nginx must not buffer the stream.
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    let closed = false;
    const timers: NodeJS.Timeout[] = [];
    let unsubscribe: () => Promise<void> = async () => undefined;
    const close = () => {
      if (closed) return;
      closed = true;
      timers.forEach(clearInterval);
      void unsubscribe();
      res.end();
    };
    const send = (event: DreamEvent) => {
      if (closed) return;
      res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
      if (event.type === 'ready' || event.type === 'error' || event.type === 'questions') close();
    };
    res.on('close', close);

    unsubscribe = await this.events.subscribe(dreamId, send);
    timers.push(setInterval(() => !closed && res.write(': keep-alive\n\n'), HEARTBEAT_MS));
    timers.push(setTimeout(close, STREAM_MAX_MS));

    const status = await this.dreams.status(userId, dreamId);
    if (status.status === 'ready') {
      send({ type: 'ready', dream: await this.dreams.detail(userId, dreamId) });
    } else if (status.status === 'awaiting_answers' && status.questions) {
      send({ type: 'questions', ...status.questions });
    } else if (status.status === 'failed') {
      send({
        type: 'error',
        code: status.errorCode ?? 'DREAM_FAILED',
        message: 'We could not read this dream right now. Try again in a moment.',
      });
    } else {
      send({ type: 'step', analysisStep: status.analysisStep });
    }
  }
}
