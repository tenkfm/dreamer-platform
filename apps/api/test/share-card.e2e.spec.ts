import type { INestApplication } from '@nestjs/common';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { KIE_CLIENT } from '../src/ai/kie/kie.client';
import { KieTasksService } from '../src/ai/kie/kie-tasks.service';
import { LLM_PROVIDERS } from '../src/ai/llm/llm.service';
import { MockLlmProvider } from '../src/ai/llm/mock.provider';
import { DreamImageService } from '../src/images/dream-image.service';
import { InterpretationService } from '../src/interpretation/interpretation.service';
import { findChromium } from '../src/share/browser.service';
import { ShareCardService } from '../src/share/share-card.service';
import { MemoryStorage } from '../src/storage/memory.storage';
import { OBJECT_STORAGE } from '../src/storage/object-storage';
import { createTestApp, fakeQueue } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { fakeKie } from './fake-kie';
import { resetRedis } from './redis';

const prisma = testPrisma();
const browser = findChromium(process.env.CHROMIUM_PATH || undefined);

describe('share card', () => {
  let app: INestApplication;
  let kie: ReturnType<typeof fakeKie>;
  let storage: MemoryStorage;
  let queue: ReturnType<typeof fakeQueue>;

  // One app for the file: the browser stays warm between tests, as in a worker.
  beforeAll(async () => {
    kie = fakeKie();
    storage = new MemoryStorage();
    queue = fakeQueue();
    app = await createTestApp({
      real: true,
      queue,
      overrides: [
        [KIE_CLIENT, kie],
        [OBJECT_STORAGE, storage],
        [LLM_PROVIDERS, [new MockLlmProvider(0)]],
      ],
    });
  });
  afterAll(() => app.close());
  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    storage.objects.clear();
    queue.added.length = 0;
  });

  async function dreamWithImage(finishImage = true) {
    const session = await signedInUser(app);
    const { body } = await request(app.getHttpServer())
      .post('/v1/dreams')
      .set(session.auth)
      .send({
        clientId: `client-${Math.random().toString(36).slice(2)}`,
        text: 'I was flying over a frozen lake at sunrise.',
      })
      .expect(201);
    await app.get(InterpretationService).run(body.id, true);
    await app.get(DreamImageService).generate(body.id);
    if (finishImage) {
      const taskId = [...kie.tasks.keys()].at(-1)!;
      kie.succeed(taskId);
      await app.get(KieTasksService).poll(taskId);
    }
    return { ...session, dreamId: body.id as string };
  }
  const get = (auth: Record<string, string>, id: string) =>
    request(app.getHttpServer()).get(`/v1/dreams/${id}/share-card`).set(auth);
  const renders = () => queue.added.filter((j) => j.queue === 'share-card');

  it('waits for the first image, then queues the render', async () => {
    const pending = await dreamWithImage(false);
    await get(pending.auth, pending.dreamId).expect(202);
    expect(renders()).toHaveLength(0);

    const { auth, dreamId } = await dreamWithImage();
    const res = await get(auth, dreamId).expect(202);
    expect(res.headers['retry-after']).toBe('1');
    expect(renders()[0]).toMatchObject({ name: 'render', data: { dreamId } });
  });

  it('only for the owner, and only a finished dream', async () => {
    const { dreamId } = await dreamWithImage();
    const stranger = await signedInUser(app);
    await get(stranger.auth, dreamId).expect(404);
    const fresh = await signedInUser(app);
    const { body } = await request(app.getHttpServer())
      .post('/v1/dreams')
      .set(fresh.auth)
      .send({ clientId: 'client-unfinished', text: 'Water everywhere.' })
      .expect(201);
    await get(fresh.auth, body.id).expect(409);
  });

  it.skipIf(!browser)(
    'renders 1080x1920 PNG within 3 s on a warm browser, cached until the card changes',
    async () => {
      const { user, auth, dreamId } = await dreamWithImage();
      const cards = app.get(ShareCardService);
      await cards.render(user.id, dreamId); // cold start of the browser

      const res = await get(auth, dreamId).expect(200);
      expect(res.body).toEqual({
        url: expect.stringMatching(/share-card-[0-9a-f]{16}\.png$/),
        width: 1080,
        height: 1920,
      });
      const key = res.body.url.replace('https://media.test/', '');
      const png = await sharp((await storage.get(key))!).metadata();
      expect(png).toMatchObject({ format: 'png', width: 1080, height: 1920 });

      // A new title is a new card; the old file goes once the new one is rendered.
      await prisma.dream.update({
        where: { id: dreamId },
        data: { title: 'The lake of pink ice' },
      });
      await get(auth, dreamId).expect(202);
      const started = Date.now();
      await cards.render(user.id, dreamId);
      expect(Date.now() - started).toBeLessThan(3000);
      const cardsLeft = await storage.list(`users/${user.id}/dreams/${dreamId}/share-card-`);
      expect(cardsLeft).toHaveLength(1);
      expect(cardsLeft[0]).not.toBe(key);
    },
    60_000,
  );
});
