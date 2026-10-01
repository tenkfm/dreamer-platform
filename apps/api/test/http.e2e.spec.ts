import { Body, Controller, Get, type INestApplication, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Public } from '../src/common/decorators/public.decorator';
import { AppException } from '../src/common/errors/app-exception';
import { ZodValidationPipe } from '../src/common/pipes/zod-validation.pipe';
import { PrismaService } from '../src/prisma/prisma.service';
import { CONTRACT_VERSION } from '../src/contract/contract-version';
import { createTestApp, fakePrisma } from './app';

const EchoSchema = z.object({ name: z.string().min(1), count: z.number().int() });

@Public()
@Controller('probe')
class ProbeController {
  @Post('echo')
  echo(@Body(new ZodValidationPipe(EchoSchema)) body: z.infer<typeof EchoSchema>) {
    return body;
  }

  @Get('premium')
  premium() {
    throw new AppException('PREMIUM_REQUIRED', 'A subscription is required', { plan: 'yearly' });
  }

  @Get('crash')
  crash() {
    throw new Error('connect ECONNREFUSED postgresql://dreamer:secret@db/dreamer');
  }

  @Throttle({ default: { limit: 2, ttl: 60_000 } })
  @Get('limited')
  limited() {
    return { ok: true };
  }
}

describe('HTTP contract', () => {
  let app: INestApplication;
  afterEach(async () => app?.close());

  it('serves health at the root with the dependency status', async () => {
    app = await createTestApp();
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', services: { database: 'up', redis: 'up' } });
    expect(res.headers['x-request-id']).toMatch(/^[\w-]{8,}$/);
  });

  it('answers 503 with the failing dependency named', async () => {
    app = await createTestApp({
      overrides: [[PrismaService, { ...fakePrisma(), ping: async () => false }]],
    });
    const res = await request(app.getHttpServer()).get('/health').expect(503);
    expect(res.body).toMatchObject({
      status: 'degraded',
      services: { database: 'down', redis: 'up' },
    });
  });

  it('puts the API under /v1', async () => {
    app = await createTestApp({ controllers: [ProbeController] });
    await request(app.getHttpServer())
      .post('/v1/probe/echo')
      .send({ name: 'a', count: 1 })
      .expect(201);
    const res = await request(app.getHttpServer()).post('/probe/echo').send({}).expect(404);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: expect.any(String) } });
  });

  it('rejects an invalid body with 400, the code and every field', async () => {
    app = await createTestApp({ controllers: [ProbeController] });
    const res = await request(app.getHttpServer())
      .post('/v1/probe/echo')
      .send({ name: '', count: 1.5 })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.issues.map((i: { path: string }) => i.path)).toEqual([
      'name',
      'count',
    ]);
  });

  it('sends an AppException with the status of its code', async () => {
    app = await createTestApp({ controllers: [ProbeController] });
    const res = await request(app.getHttpServer()).get('/v1/probe/premium').expect(402);
    expect(res.body).toEqual({
      error: {
        code: 'PREMIUM_REQUIRED',
        message: 'A subscription is required',
        details: { plan: 'yearly' },
      },
    });
  });

  it('answers a body the parser refuses as the client’s error, not a 500', async () => {
    app = await createTestApp({ controllers: [ProbeController] });
    const big = await request(app.getHttpServer())
      .post('/v1/probe/echo')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ name: 'x'.repeat(2_000_000), count: 1 }))
      .expect(413);
    expect(big.body).toEqual({
      error: { code: 'VALIDATION_FAILED', message: 'The request body is too large' },
    });
    const broken = await request(app.getHttpServer())
      .post('/v1/probe/echo')
      .set('Content-Type', 'application/json')
      .send('{"name": "a",')
      .expect(400);
    // V8's parse message quotes the body; it must not come back.
    expect(broken.body.error).toEqual({
      code: 'VALIDATION_FAILED',
      message: 'The request body or parameters cannot be read',
    });
  });

  it('serves the contract as Swagger UI at /docs, with this server first', async () => {
    app = await createTestApp({ controllers: [ProbeController] });
    const page = await request(app.getHttpServer()).get('/docs').expect(200);
    expect(page.text).toContain('Dreamer API');
    const assets = [
      ...page.text.matchAll(/(?:src|href)="\.?\/?(?:docs\/)?([\w.-]+\.(?:js|css))"/g),
    ].map((m) => m[1]);
    expect(assets.length).toBeGreaterThan(1);
    for (const asset of assets)
      await request(app.getHttpServer()).get(`/docs/${asset}`).expect(200);

    const { body } = await request(app.getHttpServer()).get('/docs/openapi.json').expect(200);
    expect(body.info).toMatchObject({ title: 'Dreamer API', version: CONTRACT_VERSION });
    expect(body.servers[0]).toEqual({ url: 'http://localhost:3100', description: 'This server' });
    expect(Object.keys(body.paths)).toContain('/v1/dreams');
    await request(app.getHttpServer()).get('/docs/openapi.yaml').expect(200);
  });

  it('hides what an unexpected error says', async () => {
    app = await createTestApp({ controllers: [ProbeController] });
    const res = await request(app.getHttpServer()).get('/v1/probe/crash').expect(500);
    expect(res.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Unexpected error' } });
    expect(JSON.stringify(res.body)).not.toContain('secret');
  });

  it('rate-limits with RATE_LIMITED and Retry-After', async () => {
    app = await createTestApp({ controllers: [ProbeController] });
    const server = app.getHttpServer();
    await request(server).get('/v1/probe/limited').expect(200);
    await request(server).get('/v1/probe/limited').expect(200);
    const res = await request(server).get('/v1/probe/limited').expect(429);
    expect(res.body.error).toMatchObject({
      code: 'RATE_LIMITED',
      details: { retryAfterSec: expect.any(Number) },
    });
    expect(res.headers['retry-after']).toBeDefined();
  });
});
