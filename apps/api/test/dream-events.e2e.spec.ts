import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import supertest from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LLM_PROVIDERS } from '../src/ai/llm/llm.service';
import { MockLlmProvider } from '../src/ai/llm/mock.provider';
import { InterpretationService } from '../src/interpretation/interpretation.service';
import { createTestApp } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();

/** Opens the event stream and resolves with the parsed events once the server ends it. */
function readStream(
  app: INestApplication,
  path: string,
  token: string,
): Promise<{
  status: number;
  type: string;
  events: Array<{ event: string; data: { type: string } }>;
  raw: string;
}> {
  const server = app.getHttpServer();
  if (!server.listening) server.listen(0);
  const { port } = server.address() as AddressInfo;
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      { port, path, headers: { Authorization: `Bearer ${token}` } },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          const events = raw
            .split('\n\n')
            .filter((block) => block.startsWith('event:'))
            .map((block) => {
              const [eventLine, dataLine] = block.split('\n');
              return { event: eventLine!.slice(7), data: JSON.parse(dataLine!.slice(6)) };
            });
          resolve({
            status: res.statusCode ?? 0,
            type: String(res.headers['content-type']),
            events,
            raw,
          });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

describe('GET /v1/dreams/:id/events', () => {
  let app: INestApplication;
  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    app = await createTestApp({
      real: true,
      overrides: [[LLM_PROVIDERS, [new MockLlmProvider(50)]]],
    });
  });
  afterEach(() => app.close());

  it('streams the steps and the main lens, then the finished dream, and ends', async () => {
    const { auth, tokens } = await signedInUser(app);
    const { body } = await supertest(app.getHttpServer())
      .post('/v1/dreams')
      .set(auth)
      .send({ clientId: 'client-sse-1', text: 'I was flying over a frozen lake at sunrise.' })
      .expect(201);

    const streaming = readStream(app, `/v1/dreams/${body.id}/events`, tokens.accessToken);
    await new Promise((r) => setTimeout(r, 100));
    await app.get(InterpretationService).run(body.id, true);
    const result = await streaming;

    expect(result.status).toBe(200);
    expect(result.type).toContain('text/event-stream');
    const types = result.events.map((e) => e.event);
    expect(types[0]).toBe('step');
    expect(types).toContain('text');
    expect(types.at(-1)).toBe('ready');
    expect(result.events.at(-1)?.data).toMatchObject({
      type: 'ready',
      dream: { id: body.id, status: 'ready', analysisStep: 4 },
    });
  });

  it('answers at once for a dream already finished', async () => {
    const { auth, tokens } = await signedInUser(app);
    const { body } = await supertest(app.getHttpServer())
      .post('/v1/dreams')
      .set(auth)
      .send({ clientId: 'client-sse-2', text: 'Water everywhere.' })
      .expect(201);
    await app.get(InterpretationService).run(body.id, true);
    const result = await readStream(app, `/v1/dreams/${body.id}/events`, tokens.accessToken);
    expect(result.events.map((e) => e.event)).toEqual(['ready']);
  });

  it('reports a failed dream as an error event', async () => {
    const { auth, tokens } = await signedInUser(app);
    const { body } = await supertest(app.getHttpServer())
      .post('/v1/dreams')
      .set(auth)
      .send({ clientId: 'client-sse-3', text: 'Water everywhere.' })
      .expect(201);
    await prisma.dream.update({
      where: { id: body.id },
      data: { status: 'failed', errorCode: 'PROVIDER_UNAVAILABLE' },
    });
    const result = await readStream(app, `/v1/dreams/${body.id}/events`, tokens.accessToken);
    expect(result.events).toEqual([
      {
        event: 'error',
        data: expect.objectContaining({ type: 'error', code: 'PROVIDER_UNAVAILABLE' }),
      },
    ]);
  });

  it('answers 404 as JSON for somebody else’s dream', async () => {
    const anna = await signedInUser(app);
    const bob = await signedInUser(app);
    const { body } = await supertest(app.getHttpServer())
      .post('/v1/dreams')
      .set(anna.auth)
      .send({ clientId: 'client-sse-4', text: 'Water everywhere.' })
      .expect(201);
    const res = await supertest(app.getHttpServer())
      .get(`/v1/dreams/${body.id}/events`)
      .set(bob.auth)
      .expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
