import type { INestApplication } from '@nestjs/common';
import { DreamDetailSchema, DreamStatusResponseSchema, type DreamEvent } from '@dreamer/shared';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { MockEmbeddingProvider } from '../src/ai/embeddings/mock-embedding.provider';
import { AppConfigService } from '../src/config/app-config.service';
import { validateEnv } from '../src/config/env.schema';
import { LLM_PROVIDERS } from '../src/ai/llm/llm.service';
import { MockLlmProvider } from '../src/ai/llm/mock.provider';
import { DreamEventsService } from '../src/dreams/dream-events.service';
import { InterpretationService } from '../src/interpretation/interpretation.service';
import { findingText } from '../src/knowledge/kb-search';
import { createTestApp, fakeQueue } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();
const TEXT = 'My teeth started falling out one by one while I was talking at a family dinner.';

const CARDS = [
  {
    id: 'W1-1',
    claim: 'Teeth grinding was associated with more dreams about teeth in adults.',
    topics: ['typical_dreams', 'physical_health'],
    conditions: [],
    symbols: ['teeth-falling-out'],
    appUse: 'Context for dreams about teeth falling out.',
  },
  {
    id: 'W2-1',
    claim: 'Recurring dreams went with more negative dream content in young adults.',
    topics: ['recurring', 'emotion'],
    conditions: ['recurring_dream'],
    symbols: [],
    appUse: 'Context for a dream that keeps coming back.',
  },
];

/** A small knowledge base embedded with the mock - what the API runs on without keys. */
async function seedCards(): Promise<void> {
  const mock = new MockEmbeddingProvider();
  const vectors = await mock.embed(CARDS.map(findingText));
  for (const [i, card] of CARDS.entries()) {
    const sourceId = card.id.split('-')[0]!;
    await prisma.kbSource.create({
      data: {
        id: sourceId,
        kind: 'paper',
        title: `Study ${sourceId}`,
        authors: [],
        year: 2020,
        doi: `10.1000/${sourceId.toLowerCase()}`,
        tier: 'B',
        retrievedAt: new Date('2026-11-26'),
      },
    });
    await prisma.kbFinding.create({
      data: {
        ...card,
        sourceId,
        population: 'adults',
        method: 'survey',
        domain: 'psyche',
        strength: 'medium',
        embedding: vectors[i]!,
        embeddingModel: mock.model,
      },
    });
  }
}

describe('the research reading and its questions (INTERPRET_KB=on)', () => {
  let app: INestApplication;
  let queue: ReturnType<typeof fakeQueue>;
  // The config module validates env once, on import: the flag goes in through the service.
  const config = new AppConfigService(
    new ConfigService(validateEnv({ ...process.env, INTERPRET_KB: 'on', EMBEDDING_MODEL: '' })),
  );

  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    await seedCards();
    queue = fakeQueue();
    app = await createTestApp({
      real: true,
      queue,
      overrides: [
        [LLM_PROVIDERS, [new MockLlmProvider(0)]],
        [AppConfigService, config],
      ],
    });
  });
  afterEach(() => app.close());

  const http = () => request(app.getHttpServer());
  const run = (id: string) => app.get(InterpretationService).run(id, true);

  it('asks first, goes on with the answers, and cites only what it found', async () => {
    const { auth } = await signedInUser(app);
    const { body } = await http()
      .post('/v1/dreams')
      .set(auth)
      .send({ clientId: 'client-kb-01', text: TEXT, dialogue: true })
      .expect(201);

    const events: DreamEvent[] = [];
    const stop = await app.get(DreamEventsService).subscribe(body.id, (e) => events.push(e));
    await run(body.id);
    await new Promise((r) => setTimeout(r, 50));
    await stop();
    expect(events).toContainEqual({
      type: 'questions',
      round: 1,
      questions: [
        {
          id: 'r1q1',
          text: 'Has this dream come back before?',
          options: ['Yes, often', 'Once or twice', 'No, it is new'],
        },
      ],
    });

    const status = DreamStatusResponseSchema.parse(
      (await http().get(`/v1/dreams/${body.id}/status`).set(auth).expect(200)).body,
    );
    expect(status).toMatchObject({ status: 'awaiting_answers', questions: { round: 1 } });
    // Questions and answers come from what the person told: sealed like the dream text.
    const row = await prisma.dreamDialogue.findUniqueOrThrow({ where: { dreamId: body.id } });
    expect(row.state).not.toContain('come back');
    expect(row.round).toBe(1);

    // Another round's answers change nothing.
    await http()
      .post(`/v1/dreams/${body.id}/answers`)
      .set(auth)
      .send({ round: 2, answers: [] })
      .expect(202);
    expect((await prisma.dream.findUniqueOrThrow({ where: { id: body.id } })).status).toBe(
      'awaiting_answers',
    );

    const answered = await http()
      .post(`/v1/dreams/${body.id}/answers`)
      .set(auth)
      .send({ round: 1, answers: [{ id: 'r1q1', answer: 'Yes, often' }] })
      .expect(202);
    expect(answered.body).toMatchObject({ status: 'analyzing', questions: null });
    expect(queue.added.at(-1)).toMatchObject({
      queue: 'interpret',
      options: { jobId: `interpret.${body.id}.101` },
    });
    // The same POST again (a retry): nothing new is queued.
    const queued = queue.added.length;
    await http()
      .post(`/v1/dreams/${body.id}/answers`)
      .set(auth)
      .send({ round: 1, answers: [] })
      .expect(202);
    expect(queue.added).toHaveLength(queued);

    await run(body.id);
    const detail = DreamDetailSchema.parse(
      (await http().get(`/v1/dreams/${body.id}`).set(auth).expect(200)).body,
    );
    expect(detail.status).toBe('ready');
    const research = detail.interpretation?.research;
    expect(research?.sources.map((s) => s.url)).toEqual([
      'https://doi.org/10.1000/w1',
      'https://doi.org/10.1000/w2',
    ]);
    expect(research?.sections[0]?.text).toMatch(/\[1\]/);
    // Older apps read the lens: the same reading, without the numbers.
    expect(detail.interpretation?.lenses.psychology).toContain('Dreams like this are common');
    expect(detail.interpretation?.lenses.psychology).not.toMatch(/\[\d\]/);
    const stored = await prisma.interpretation.findUniqueOrThrow({ where: { dreamId: body.id } });
    expect(stored.promptVersion).toMatch(/\+kb-reading\/v3$/);
  });

  it('reads a dream without dialogue in one go, with its sources', async () => {
    const { auth } = await signedInUser(app);
    const { body } = await http()
      .post('/v1/dreams')
      .set(auth)
      .send({ clientId: 'client-kb-02', text: TEXT })
      .expect(201);
    await run(body.id);
    const detail = DreamDetailSchema.parse(
      (await http().get(`/v1/dreams/${body.id}`).set(auth).expect(200)).body,
    );
    expect(detail.status).toBe('ready');
    expect(detail.interpretation?.research?.sources.length).toBeGreaterThan(0);
  });

  it('leaves a crisis dream to the support screen: no questions, no reading', async () => {
    const { auth } = await signedInUser(app);
    const { body } = await http()
      .post('/v1/dreams')
      .set(auth)
      .send({
        clientId: 'client-kb-03',
        text: 'I dreamed I did not want to wake up anymore, and I still feel that way. I dont want to live.',
        dialogue: true,
      })
      .expect(201);
    await run(body.id);
    const detail = DreamDetailSchema.parse(
      (await http().get(`/v1/dreams/${body.id}`).set(auth).expect(200)).body,
    );
    expect(detail.status).toBe('ready');
    expect(detail.interpretation).toMatchObject({ safetyFlag: true, research: null });
  });
});
