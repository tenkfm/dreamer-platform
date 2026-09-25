import type { INestApplication } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LLM_PROVIDERS } from '../src/ai/llm/llm.service';
import { LlmError, type LlmProvider } from '../src/ai/llm/llm.types';
import { MockLlmProvider } from '../src/ai/llm/mock.provider';
import { EMAIL_TRANSPORT, MemoryTransport } from '../src/email/email.transport';
import { InterpretationService } from '../src/interpretation/interpretation.service';
import { logCapture } from '../src/logging/logging.module';
import { createTestApp } from './app';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';
import { rcEvent, WEBHOOK_AUTH } from './revenuecat';

const prisma = testPrisma();

/* Values that must never appear in a log line - marked so any leak is unmistakable. */
const EMAIL = 'leak.canary@example.com';
const DREAM = 'I dreamed of the SAPPHIRECANARY lighthouse and my sister crying.';
const NOTES = 'Private NOTESCANARY about my therapy.';
const TITLE = 'The TITLECANARY night';
const DEVICE_TOKEN = 'cafe'.repeat(16);

/** Fails its first call - the path where errors (and their messages) get logged. */
class FlakyProvider implements LlmProvider {
  readonly name = 'kie';
  readonly model = 'flaky';
  private calls = 0;
  async structured(...args: Parameters<MockLlmProvider['structured']>) {
    if (this.calls++ === 0) throw new LlmError('server_error', '500 upstream error', undefined, 10);
    return new MockLlmProvider(0).structured(...args);
  }
  async stream(...args: Parameters<MockLlmProvider['stream']>) {
    return new MockLlmProvider(0).stream(...args);
  }
}

describe('no personal content in the logs (BE-10.5)', () => {
  let app: INestApplication;
  const lines: string[] = [];

  beforeAll(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    logCapture.stream = { write: (line) => void lines.push(line) };
    logCapture.level = 'debug';
    const outbox = new MemoryTransport();
    app = await createTestApp({
      real: true,
      overrides: [
        [EMAIL_TRANSPORT, outbox],
        [LLM_PROVIDERS, [new FlakyProvider(), new MockLlmProvider(0)]],
      ],
    });
    // As main.ts does: every Nest logger line goes through pino.
    app.useLogger(app.get(Logger));
    Object.assign(globalThis, { __outbox: outbox });
  });
  afterAll(async () => {
    await app.close();
    delete logCapture.stream;
    delete logCapture.level;
  });

  it('a whole journey logs ids and outcomes, never what the person wrote', async () => {
    const outbox = (globalThis as unknown as { __outbox: MemoryTransport }).__outbox;
    const http = () => request(app.getHttpServer());

    await http().post('/v1/auth/email/request').send({ email: EMAIL }).expect(202);
    const linkToken = /token=([\w-]+)/.exec(outbox.sent[0]!.text)![1]!;
    const session = await http()
      .post('/v1/auth/email/verify')
      .send({ token: linkToken })
      .expect(200);
    const { accessToken, refreshToken } = session.body;
    const userId = session.body.user.id;
    const auth = { Authorization: `Bearer ${accessToken}` };
    await prisma.subscription.create({
      data: { userId, status: 'active', expiresAt: new Date(Date.now() + 86_400_000) },
    });

    const dream = await http()
      .post('/v1/dreams')
      .set(auth)
      .send({ clientId: 'client-pii-1', text: DREAM })
      .expect(201);
    await app.get(InterpretationService).run(dream.body.id, true);
    await http()
      .patch(`/v1/dreams/${dream.body.id}`)
      .set(auth)
      .send({ notes: NOTES, title: TITLE })
      .expect(200);
    await http().get('/v1/dreams?q=SAPPHIRECANARY').set(auth).expect(200);
    await http()
      .post('/v1/devices')
      .set(auth)
      .send({ token: DEVICE_TOKEN, environment: 'production' })
      .expect(204);
    // Invalid input echoes nothing back into the logs either.
    await http().post('/v1/dreams').set(auth).send({ clientId: 'x', text: DREAM }).expect(400);
    await http()
      .post('/v1/webhooks/revenuecat')
      .set(WEBHOOK_AUTH)
      .send({
        event: {
          ...rcEvent('INITIAL_PURCHASE', userId),
          subscriber_attributes: { $email: { value: EMAIL } },
        },
      })
      .expect(200);
    await http().get('/v1/me/export').set(auth).expect(200);
    await http().post('/v1/auth/refresh').send({ refreshToken }).expect(200);

    const log = lines.join('\n');
    expect(lines.length).toBeGreaterThan(10);
    // The logs did record the journey...
    expect(log).toContain(dream.body.id);
    expect(log).toMatch(/LLM kie attempt 1 failed/);
    // ...and none of what the person wrote or holds.
    for (const secret of [
      EMAIL,
      'SAPPHIRECANARY',
      'NOTESCANARY',
      'TITLECANARY',
      DEVICE_TOKEN,
      accessToken,
      refreshToken,
      linkToken,
    ])
      expect(log, `a log line contains ${secret.slice(0, 16)}`).not.toContain(secret);
  });
});
