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

/** Empties the test Redis database (db 1 - see test/setup.ts). Refuses any other. */
export async function resetRedis(): Promise<void> {
  const url = process.env.REDIS_URL ?? '';
  if (!/\/1$/.test(url)) throw new Error(`Refusing to flush a non-test Redis database: ${url}`);
  const { Redis } = await import('ioredis');
  const client = new Redis(url, { maxRetriesPerRequest: 1 });
  try {
    await client.flushdb();
  } finally {
    client.disconnect();
  }
}
