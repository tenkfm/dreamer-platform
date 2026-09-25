import { Injectable } from '@nestjs/common';
import { AppException } from '../errors/app-exception';
import { RedisService } from '../../redis/redis.service';

export interface LimitResult {
  allowed: boolean;
  count: number;
  retryAfterSec: number;
}

/**
 * Fixed-window counters in Redis, shared by every API process - the global
 * throttler is per process and per IP; these are per whatever the caller keys
 * by (an email, a user, an IP) and survive restarts.
 */
@Injectable()
export class RateLimitService {
  constructor(private readonly redis: RedisService) {}

  async hit(key: string, limit: number, windowSec: number): Promise<LimitResult> {
    const redisKey = `rl:${key}`;
    const results = await this.redis.client
      .multi()
      .incr(redisKey)
      .expire(redisKey, windowSec, 'NX')
      .ttl(redisKey)
      .exec();
    const count = Number(results?.[0]?.[1] ?? 0);
    const ttl = Number(results?.[2]?.[1] ?? windowSec);
    return { allowed: count <= limit, count, retryAfterSec: ttl > 0 ? ttl : windowSec };
  }

  /** Counts the hit and throws RATE_LIMITED (with retryAfterSec) once over the limit. */
  async consume(key: string, limit: number, windowSec: number): Promise<void> {
    const result = await this.hit(key, limit, windowSec);
    if (!result.allowed) {
      throw new AppException('RATE_LIMITED', 'Too many requests, try again later', {
        retryAfterSec: result.retryAfterSec,
      });
    }
  }

  async count(key: string): Promise<number> {
    return Number((await this.redis.client.get(`rl:${key}`)) ?? 0);
  }

  /** Undoes one hit (never below zero). */
  async decrement(key: string): Promise<void> {
    const left = await this.redis.client.decr(`rl:${key}`);
    if (left <= 0) await this.redis.client.del(`rl:${key}`);
  }

  async reset(key: string): Promise<void> {
    await this.redis.client.del(`rl:${key}`);
  }
}
