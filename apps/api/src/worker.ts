import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';

/**
 * The worker process: the same application, without an HTTP server, consuming
 * the queues. Production runs exactly one (RUN_WORKERS=true); a second would
 * run every repeatable job twice. SIGTERM lets running jobs finish first
 * (QueueService.onApplicationShutdown).
 */
async function bootstrap(): Promise<void> {
  process.env.RUN_WORKERS = 'true';
  const app = await NestFactory.createApplicationContext(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  app.get(Logger).log('Worker started', 'Bootstrap');
}

void bootstrap();
