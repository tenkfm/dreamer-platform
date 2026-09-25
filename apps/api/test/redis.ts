import { randomUUID } from 'node:crypto';
import { AppConfigService } from '../src/config/app-config.service';
import { RedisService } from '../src/redis/redis.service';

/**
 * A real Redis (the dev stack locally, a service in CI) under a prefix of its
 * own, so parallel runs and the dev app never see each other's jobs.
 */
export function realRedis(overrides: Record<string, unknown> = {}) {
  const values: Record<string, unknown> = {
    REDIS_URL: process.env.REDIS_URL,
    QUEUE_PREFIX: `test-${randomUUID().slice(0, 8)}`,
    RUN_WORKERS: true,
    ...overrides,
  };
  const config = { get: (key: string) => values[key] } as unknown as AppConfigService;
  return { config, redis: new RedisService(config) };
}
