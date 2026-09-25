import { afterAll, describe, expect, it } from 'vitest';
import { realRedis } from '../../../test/redis';
import { RateLimitService } from './rate-limit.service';

describe('RateLimitService (real Redis)', () => {
  const { redis } = realRedis();
  const limits = new RateLimitService(redis);
  const key = `test:${Math.random()}`;
  afterAll(() => redis.onApplicationShutdown());

  it('allows up to the limit, then refuses with the time left', async () => {
    for (let i = 0; i < 3; i++) expect((await limits.hit(key, 3, 60)).allowed).toBe(true);
    const over = await limits.hit(key, 3, 60);
    expect(over).toMatchObject({ allowed: false, count: 4 });
    expect(over.retryAfterSec).toBeGreaterThan(0);
    await expect(limits.consume(key, 3, 60)).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    await limits.reset(key);
    expect((await limits.hit(key, 3, 60)).allowed).toBe(true);
  });
});
