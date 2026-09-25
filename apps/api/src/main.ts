import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { AppConfigService } from './config/app-config.service';
import { setupApp } from './setup-app';

async function bootstrap(): Promise<void> {
  // rawBody: webhook signatures are computed over the exact bytes received.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    rawBody: true,
  });
  app.useLogger(app.get(Logger));
  await setupApp(app);

  const config = app.get(AppConfigService);
  await app.listen(config.get('PORT'));
  app
    .get(Logger)
    .log(
      `API on ${config.get('APP_URL')} (workers: ${config.get('RUN_WORKERS') ? 'on' : 'off'})`,
      'Bootstrap',
    );
}

void bootstrap();
