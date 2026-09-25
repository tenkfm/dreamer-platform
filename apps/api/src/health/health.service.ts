import { Injectable } from '@nestjs/common';
import type { Health } from '@dreamer/shared';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { API_VERSION } from '../version';

@Injectable()
export class HealthService {
  private readonly startedAt = Date.now();

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async check(): Promise<Health> {
    const [database, redis] = await Promise.all([this.prisma.ping(), this.redis.ping()]);
    return {
      status: database && redis ? 'ok' : 'degraded',
      version: API_VERSION,
      uptimeSec: Math.round((Date.now() - this.startedAt) / 1000),
      services: { database: database ? 'up' : 'down', redis: redis ? 'up' : 'down' },
    };
  }
}
