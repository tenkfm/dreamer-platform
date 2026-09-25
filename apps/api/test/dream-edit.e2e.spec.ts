import type { INestApplication } from '@nestjs/common';
import type { Job } from 'bullmq';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CleanupProcessor } from '../src/account/cleanup.processor';
import { MemoryStorage } from '../src/storage/memory.storage';
import { OBJECT_STORAGE } from '../src/storage/object-storage';
import { createTestApp, fakeQueue } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();

describe('a dream after it is told: notes, title, deletion', () => {
  let app: INestApplication;
  let queue: ReturnType<typeof fakeQueue>;
  let storage: MemoryStorage;
  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    queue = fakeQueue();
    storage = new MemoryStorage();
    app = await createTestApp({ real: true, queue, overrides: [[OBJECT_STORAGE, storage]] });
  });
  afterEach(() => app.close());

  const server = () => app.getHttpServer();
  async function told() {
    const session = await signedInUser(app);
    const { body } = await request(server())
      .post('/v1/dreams')
      .set(session.auth)
      .send({
        clientId: `client-${Math.random().toString(36).slice(2)}`,
        text: 'An owl on the windowsill.',
      })
      .expect(201);
    return { ...session, dreamId: body.id as string };
  }

  it('saves notes and a title of the user’s own; the new title is searchable', async () => {
    const { auth, dreamId } = await told();
    const notes = await request(server())
      .patch(`/v1/dreams/${dreamId}`)
      .set(auth)
      .send({ notes: 'Work stress, for sure.' })
      .expect(200);
    expect(notes.body).toMatchObject({ id: dreamId, notes: 'Work stress, for sure.' });

    const titled = await request(server())
      .patch(`/v1/dreams/${dreamId}`)
      .set(auth)
      .send({ title: '  The watchful owl  ' })
      .expect(200);
    expect(titled.body).toMatchObject({
      title: 'The watchful owl',
      notes: 'Work stress, for sure.',
    });
    const found = await request(server()).get('/v1/dreams?q=watchful').set(auth).expect(200);
    expect(found.body.items.map((d: { id: string }) => d.id)).toEqual([dreamId]);
  });

  it('refuses an empty or oversized patch, and another user’s dream', async () => {
    const { auth, dreamId } = await told();
    await request(server()).patch(`/v1/dreams/${dreamId}`).set(auth).send({}).expect(400);
    await request(server())
      .patch(`/v1/dreams/${dreamId}`)
      .set(auth)
      .send({ notes: 'x'.repeat(4001) })
      .expect(400);
    const stranger = await signedInUser(app);
    await request(server())
      .patch(`/v1/dreams/${dreamId}`)
      .set(stranger.auth)
      .send({ notes: 'mine now' })
      .expect(404);
    expect((await prisma.dream.findUniqueOrThrow({ where: { id: dreamId } })).notes).toBe('');
  });

  it('deletes the dream with everything on it, and its files through the cleanup queue', async () => {
    const { user, auth, dreamId } = await told();
    const prefix = `users/${user.id}/dreams/${dreamId}/`;
    await storage.put(`${prefix}image-v1.webp`, Buffer.from('i'), 'image/webp');
    await storage.put(`${prefix}audio-psychology-abc.mp3`, Buffer.from('a'), 'audio/mpeg');
    await storage.put(
      `users/${user.id}/dreams/other/image-v1.webp`,
      Buffer.from('o'),
      'image/webp',
    );

    const stranger = await signedInUser(app);
    await request(server()).delete(`/v1/dreams/${dreamId}`).set(stranger.auth).expect(404);
    await request(server()).delete(`/v1/dreams/${dreamId}`).set(auth).expect(204);
    expect(await prisma.dream.findUnique({ where: { id: dreamId } })).toBeNull();
    await request(server()).get(`/v1/dreams/${dreamId}`).set(auth).expect(404);
    await request(server()).delete(`/v1/dreams/${dreamId}`).set(auth).expect(404);

    const job = queue.added.find((j) => j.queue === 'cleanup');
    expect(job).toMatchObject({
      name: 'delete-prefix',
      data: { prefix },
      options: { attempts: 5 },
    });
    await app.get(CleanupProcessor).handle({ name: job!.name, data: job!.data } as Job);
    expect(await storage.list(prefix)).toEqual([]);
    expect(await storage.list(`users/${user.id}/`)).toHaveLength(1);
  });

  it('the cleanup job never deletes outside a user’s folder', async () => {
    const processor = app.get(CleanupProcessor);
    for (const prefix of ['', 'users/', 'library/', 'users/../'])
      await expect(
        processor.handle({ name: 'delete-prefix', data: { prefix } } as Job),
      ).rejects.toThrow(/Refusing/);
  });
});
