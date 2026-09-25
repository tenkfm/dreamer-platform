import { Controller, type INestApplication, type Provider, type Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DiscoveryModule } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { QueueService } from '../src/queue/queue.service';
import { RedisService } from '../src/redis/redis.service';
import { setupApp } from '../src/setup-app';

export interface TestAppOptions {
  /** Extra controllers mounted for the test (e.g. a probe that throws). */
  controllers?: Type[];
  /** Provider overrides: `[[PrismaService, fake]]`. */
  overrides?: Array<[unknown, unknown]>;
  providers?: Provider[];
  /**
   * Keep the real Prisma and Redis - the test database and Redis db 1 (see
   * test/setup.ts). The queue stays a recorder either way: HTTP tests check
   * what was enqueued, workers are tested on their own.
   */
  real?: boolean;
  /** The queue recorder to use (pass one to assert on it). */
  queue?: ReturnType<typeof fakeQueue>;
  /** Mount AdminJS (slow to load, so only for the tests of the admin). */
  admin?: boolean;
}

/** Stand-ins for the two connections, so an HTTP-level test needs no infrastructure. */
export const fakePrisma = () => ({
  ping: async () => true,
  $connect: async () => undefined,
  $disconnect: async () => undefined,
});
/** Records what would have been enqueued, for assertions. */
export const fakeQueue = () => {
  const added: Array<{ queue: string; name: string; data: unknown; options?: unknown }> = [];
  return {
    added,
    add: async (queue: string, name: string, data: unknown, options?: unknown) => {
      // The rule BullMQ enforces only on a real queue - checked here so tests catch it.
      const id = (options as { jobId?: string } | undefined)?.jobId;
      if (id?.includes(':')) throw new Error(`Job id "${id}" contains ":" (BullMQ refuses it)`);
      added.push({ queue, name, data, options });
      return { id: `job-${added.length}` };
    },
    registerWorker: () => null,
    // No finished jobs: what the health check sees on an idle system.
    getQueue: () => ({ getJobs: async () => [] }),
    runsWorkers: false,
    onModuleInit: () => undefined,
    onModuleDestroy: async () => undefined,
  };
};
export const fakeRedis = () => ({
  ping: async () => true,
  createConnection: () => ({}),
  client: {},
  onModuleDestroy: async () => undefined,
});

/**
 * The real AppModule, wired exactly like main.ts (`setupApp`), with the
 * infrastructure swapped for fakes unless asked otherwise.
 */
export async function createTestApp(options: TestAppOptions = {}): Promise<INestApplication> {
  @Controller()
  class NoopController {}

  let builder = Test.createTestingModule({
    // DiscoveryModule: lets tests enumerate the mounted routes (test/routes.ts).
    imports: [AppModule, DiscoveryModule],
    controllers: options.controllers ?? [NoopController],
    providers: options.providers ?? [],
  });
  builder = builder.overrideProvider(QueueService).useValue(options.queue ?? fakeQueue());
  if (!options.real) {
    builder = builder
      .overrideProvider(PrismaService)
      .useValue(fakePrisma())
      .overrideProvider(RedisService)
      .useValue(fakeRedis());
  }
  for (const [token, value] of options.overrides ?? []) {
    builder = builder.overrideProvider(token).useValue(value);
  }
  const module = await builder.compile();
  // rawBody as in main.ts: App Attest signs the exact bytes of a request.
  const app = module.createNestApplication<NestExpressApplication>({
    logger: false,
    rawBody: true,
  });
  await setupApp(app, { admin: options.admin ?? false });
  await app.init();
  return app;
}
