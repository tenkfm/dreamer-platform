import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import type { DreamEvent } from '@dreamer/shared';
import type { Redis } from 'ioredis';
import { RedisService } from '../redis/redis.service';

const channel = (dreamId: string) => `dream-events:${dreamId}`;

/**
 * Progress of an interpretation, from the worker to whichever API process
 * holds the app's SSE connection: Redis pub/sub, one channel per dream.
 * Fire-and-forget - the database stays the source of truth, and /status
 * answers from it when a stream is missed.
 */
@Injectable()
export class DreamEventsService implements OnApplicationShutdown {
  private readonly logger = new Logger(DreamEventsService.name);
  private subscriber: Redis | null = null;
  private readonly listeners = new Map<string, Set<(event: DreamEvent) => void>>();

  constructor(private readonly redis: RedisService) {}

  async publish(dreamId: string, event: DreamEvent): Promise<void> {
    try {
      await this.redis.client.publish(channel(dreamId), JSON.stringify(event));
    } catch (error) {
      this.logger.warn(`Could not publish ${event.type} for a dream: ${(error as Error).message}`);
    }
  }

  /** Listens to one dream's events until the returned function is called. */
  async subscribe(
    dreamId: string,
    listener: (event: DreamEvent) => void,
  ): Promise<() => Promise<void>> {
    if (!this.subscriber) {
      this.subscriber = this.redis.createConnection();
      this.subscriber.on('message', (ch: string, message: string) => {
        const set = this.listeners.get(ch);
        if (!set) return;
        let event: DreamEvent;
        try {
          event = JSON.parse(message) as DreamEvent;
        } catch {
          return;
        }
        set.forEach((fn) => fn(event));
      });
    }
    const ch = channel(dreamId);
    let set = this.listeners.get(ch);
    if (!set) {
      set = new Set();
      this.listeners.set(ch, set);
      await this.subscriber.subscribe(ch);
    }
    set.add(listener);
    return async () => {
      set.delete(listener);
      if (set.size === 0) {
        this.listeners.delete(ch);
        await this.subscriber?.unsubscribe(ch).catch(() => undefined);
      }
    };
  }

  async onApplicationShutdown(): Promise<void> {
    this.listeners.clear();
    // The connection itself belongs to RedisService, which quits it.
  }
}
