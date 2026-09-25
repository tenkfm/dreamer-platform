import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { Redis } from 'ioredis';
import { AppConfigService } from '../config/app-config.service';

/**
 * Owns the Redis connections. BullMQ needs `maxRetriesPerRequest: null` for its
 * blocking commands, and every worker must get a connection of its own.
 */
@Injectable()
export class RedisService implements OnApplicationShutdown {
  private readonly logger = new Logger(RedisService.name);
  private readonly connections: Redis[] = [];
  readonly client: Redis;

  constructor(private readonly config: AppConfigService) {
    this.client = this.createConnection();
  }

  createConnection(): Redis {
    const connection = new Redis(this.config.get('REDIS_URL'), {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    });
    connection.on('error', (error) => this.logger.error(`Redis: ${error.message}`));
    this.connections.push(connection);
    return connection;
  }

  async ping(): Promise<boolean> {
    try {
      return (await this.client.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  /** Last to go: queues and workers close in onModuleDestroy, which Nest runs first. */
  async onApplicationShutdown(): Promise<void> {
    await Promise.allSettled(this.connections.map((connection) => connection.quit()));
  }
}
