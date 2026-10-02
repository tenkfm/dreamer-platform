import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DreamVideoService } from '../src/video/dream-video.service';
import { VideoRenderer } from '../src/video/video-renderer';
import { OBJECT_STORAGE } from '../src/storage/object-storage';
import { MemoryStorage } from '../src/storage/memory.storage';
import { AppConfigService } from '../src/config/app-config.service';
import { QueueService } from '../src/queue/queue.service';
import { MUSIC_BITRATE } from '../src/video/music';
import { createTestApp, fakeQueue } from './app';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const hasFfmpeg = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

describe('dream video', () => {
  let app: INestApplication;
  const prisma = testPrisma();
  const storage = new MemoryStorage();
  type Music = { path: string; offsetSec: number; loop: boolean; volume: number };
  const renders: { audioSec: number; words: number; music?: Music }[] = [];
  let failRender = false;
  let queue = fakeQueue();

  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    storage.objects.clear();
    renders.length = 0;
    failRender = false;
    queue = fakeQueue();
    app = await createTestApp({
      real: true,
      overrides: [
        [OBJECT_STORAGE, storage],
        [QueueService, queue],
        [
          VideoRenderer,
          {
            render: async (input: { audioSec: number; words: unknown[]; music?: Music }) => {
              if (failRender) throw new Error('ffmpeg exited with 1');
              renders.push({
                audioSec: input.audioSec,
                words: input.words.length,
                ...(input.music ? { music: input.music } : {}),
              });
              return { mp4: Buffer.from('mp4'), durationSec: input.audioSec + 0.8 };
            },
          },
        ],
      ],
    });
  });
  afterEach(() => app.close());

  const videos = () => app.get(DreamVideoService);

  async function dream(
    opts: {
      image?: 'ready' | 'pending' | 'failed';
      audio?: 'ready' | 'pending';
      safety?: boolean;
      emotions?: Array<'fear' | 'joy' | 'anxiety' | 'calm' | 'confusion'>;
      createdAt?: Date;
    } = {},
  ) {
    const user = await prisma.user.create({
      data: { email: `v${Date.now()}${Math.random()}@example.com` },
    });
    const d = await prisma.dream.create({
      data: {
        userId: user.id,
        clientId: `c-${Math.random()}`,
        text: 'x',
        status: 'ready',
        emotions: opts.emotions ?? [],
        ...(opts.createdAt ? { createdAt: opts.createdAt } : {}),
        interpretation: {
          create: {
            content: {},
            schemaVersion: 1,
            provider: 'mock',
            model: 'mock',
            promptVersion: 'v1',
            safetyFlag: opts.safety ?? false,
          },
        },
      },
    });
    if (opts.image) {
      await prisma.dreamImage.create({
        data: {
          dreamId: d.id,
          status: opts.image,
          provider: 'kie',
          model: 'm',
          prompt: 'p',
          r2Key: opts.image === 'ready' ? `users/${user.id}/dreams/${d.id}/image-v1.webp` : null,
        },
      });
      if (opts.image === 'ready')
        await storage.put(
          `users/${user.id}/dreams/${d.id}/image-v1.webp`,
          Buffer.from('img'),
          'image/webp',
        );
    }
    if (opts.audio) {
      await prisma.dreamAudio.create({
        data: {
          dreamId: d.id,
          lens: 'psychology',
          status: opts.audio,
          provider: 'elevenlabs',
          textHash: 'abcdef1234567890',
          r2Key: opts.audio === 'ready' ? `users/${user.id}/dreams/${d.id}/audio.mp3` : null,
          durationSec: opts.audio === 'ready' ? 12.5 : null,
          wordTimings: [{ word: 'Hello', startSec: 0, endSec: 0.4 }],
        },
      });
      if (opts.audio === 'ready')
        await storage.put(
          `users/${user.id}/dreams/${d.id}/audio.mp3`,
          Buffer.from('mp3'),
          'audio/mpeg',
        );
    }
    return prisma.dream.findUniqueOrThrow({
      where: { id: d.id },
      include: { interpretation: true, images: true, audio: true, video: true },
    });
  }

  const reload = (id: string) =>
    prisma.dream.findUniqueOrThrow({
      where: { id },
      include: { interpretation: true, images: true, audio: true, video: true },
    });

  it('waits for the image and the voice-over, then renders once and is ready', async () => {
    const waiting = await dream({ image: 'pending', audio: 'ready' });
    expect(await videos().status(waiting, 'psychology')).toMatchObject({
      status: 'pending',
      url: null,
    });
    await videos().render(waiting.id, true);
    expect(renders).toHaveLength(0);

    const both = await dream({ image: 'ready', audio: 'ready' });
    expect((await videos().status(both, 'psychology'))?.status).toBe('pending');
    await videos().render(both.id, true);
    await videos().render(both.id, true);
    expect(renders).toEqual([{ audioSec: 12.5, words: 1 }]);
    expect(await videos().status(await reload(both.id), 'psychology')).toMatchObject({
      status: 'ready',
      lens: 'psychology',
      durationSec: 13.3,
      width: 1080,
      height: 1920,
      url: expect.stringContaining('/video-'),
    });
  });

  it('has no video for a safety-flagged dream, and says failed when a render keeps failing', async () => {
    const flagged = await dream({ image: 'ready', audio: 'ready', safety: true });
    expect(await videos().status(flagged, 'psychology')).toBeNull();

    const broken = await dream({ image: 'ready', audio: 'ready' });
    failRender = true;
    await expect(videos().render(broken.id, false)).rejects.toThrow(/ffmpeg/);
    expect((await videos().status(broken, 'psychology'))?.status).toBe('pending');
    await expect(videos().render(broken.id, true)).rejects.toThrow(/ffmpeg/);
    expect((await videos().status(broken, 'psychology'))?.status).toBe('failed');

    const noImage = await dream({ image: 'failed', audio: 'ready' });
    expect((await videos().status(noImage, 'psychology'))?.status).toBe('failed');
  });

  it('lays music of the dream’s feeling under the voice, a random cut inside the track', async () => {
    // 120 s of CBR 128 kbps: the length is read from the size.
    const track = Buffer.alloc((120 * MUSIC_BITRATE) / 8);
    await storage.put('music/calm/sea-1a2b3c.mp3', track, 'audio/mpeg');
    await storage.put('music/neutral/dream-4d5e6f.mp3', Buffer.alloc(1000), 'audio/mpeg');
    const calm = await dream({ image: 'ready', audio: 'ready', emotions: ['calm'] });
    await videos().render(calm.id, true);
    const music = renders[0]!.music!;
    expect(music.path).toMatch(/music_calm_sea-1a2b3c\.mp3$/);
    expect(music.volume).toBe(0.15);
    expect(music.loop).toBe(false);
    // The 13.3 s video and a margin stay inside the track.
    expect(music.offsetSec).toBeGreaterThanOrEqual(0);
    expect(music.offsetSec).toBeLessThanOrEqual(120 - 13.3 - 3);

    // No set for fear: the neutral one, on repeat since that track is shorter than the video.
    const fear = await dream({ image: 'ready', audio: 'ready', emotions: ['fear'] });
    await videos().render(fear.id, true);
    expect(renders[1]!.music).toMatchObject({ offsetSec: 0, loop: true });
    expect(renders[1]!.music!.path).toMatch(/music_neutral_dream-4d5e6f\.mp3$/);
  });

  it('the first video of a fresh dream pushes "video ready" once; re-renders and old dreams do not', async () => {
    const pushes = () => queue.added.filter((j) => j.queue === 'push');
    const fresh = await dream({ image: 'ready', audio: 'ready' });
    await videos().render(fresh.id, true);
    await videos().render(fresh.id, true);
    expect(pushes()).toEqual([
      expect.objectContaining({
        name: 'video_ready',
        data: { userId: fresh.userId, dreamId: fresh.id, type: 'video_ready' },
        options: expect.objectContaining({ jobId: `push.video.${fresh.id}` }),
      }),
    ]);

    // A new image makes a new video of the same dream: no second push.
    await prisma.dreamImage.create({
      data: {
        dreamId: fresh.id,
        version: 2,
        status: 'ready',
        provider: 'kie',
        model: 'm',
        prompt: 'p',
        r2Key: `users/${fresh.userId}/dreams/${fresh.id}/image-v2.webp`,
      },
    });
    await storage.put(
      `users/${fresh.userId}/dreams/${fresh.id}/image-v2.webp`,
      Buffer.from('img'),
      'image/webp',
    );
    await videos().render(fresh.id, true);
    expect(renders).toHaveLength(2);
    expect(pushes()).toHaveLength(1);

    // A dream told hours ago getting its first video (opened later, a new template): no push.
    const old = await dream({
      image: 'ready',
      audio: 'ready',
      createdAt: new Date(Date.now() - 3 * 3600_000),
    });
    await videos().render(old.id, true);
    expect(renders).toHaveLength(3);
    expect(pushes()).toHaveLength(1);
  });

  it('renders without music when there is none', async () => {
    const d = await dream({ image: 'ready', audio: 'ready', emotions: ['joy'] });
    await videos().render(d.id, true);
    expect(renders).toHaveLength(1);
    expect(renders[0]!.music).toBeUndefined();
  });

  it('a dream whose video is missing (a lost job) asks the worker for it', async () => {
    const d = await dream({ image: 'ready', audio: 'ready' });
    expect((await videos().status(d, 'psychology'))?.status).toBe('pending');
    expect(queue.added.map((j) => j.queue)).toEqual(['dream-video']);
    await videos().render(d.id, true);
    queue.added.length = 0;
    expect((await videos().status(await reload(d.id), 'psychology'))?.status).toBe('ready');
    expect(queue.added).toHaveLength(0);
  });

  it('a made video is kept: another main lens or voice-over never re-renders it', async () => {
    const d = await dream({ image: 'ready', audio: 'ready' });
    await videos().render(d.id, true);
    const before = await videos().status(await reload(d.id), 'psychology');

    // The user switches the main lens and voices it (a new voice, a new model: the same).
    await prisma.profile.upsert({
      where: { userId: d.userId },
      create: { userId: d.userId, preferredLens: 'spiritual' },
      update: { preferredLens: 'spiritual' },
    });
    await prisma.dreamAudio.create({
      data: {
        dreamId: d.id,
        lens: 'spiritual',
        status: 'ready',
        provider: 'elevenlabs',
        voiceId: 'another-voice',
        textHash: 'fedcba0987654321',
        r2Key: `users/${d.userId}/dreams/${d.id}/audio-spiritual.mp3`,
        durationSec: 20,
        wordTimings: [],
      },
    });
    await storage.put(
      `users/${d.userId}/dreams/${d.id}/audio-spiritual.mp3`,
      Buffer.from('mp3'),
      'audio/mpeg',
    );
    queue.added.length = 0;
    await videos().render(d.id, true);
    expect(renders).toHaveLength(1);
    const after = await videos().status(await reload(d.id), 'spiritual');
    expect(after).toEqual(before);
    expect(after?.lens).toBe('psychology');
    expect(queue.added).toHaveLength(0);
  });

  it('a regenerated image makes a new video, read by the same voice-over', async () => {
    const d = await dream({ image: 'ready', audio: 'ready' });
    await videos().render(d.id, true);
    const first = (await reload(d.id)).video!;
    await prisma.dreamImage.create({
      data: {
        dreamId: d.id,
        version: 2,
        status: 'ready',
        provider: 'kie',
        model: 'm',
        prompt: 'p',
        r2Key: `users/${d.userId}/dreams/${d.id}/image-v2.webp`,
      },
    });
    await storage.put(
      `users/${d.userId}/dreams/${d.id}/image-v2.webp`,
      Buffer.from('i'),
      'image/webp',
    );

    // Until the new one is made, the made video still plays; a render is queued.
    queue.added.length = 0;
    expect((await videos().status(await reload(d.id), 'psychology'))?.status).toBe('ready');
    expect(queue.added.map((j) => j.queue)).toEqual(['dream-video']);

    await videos().render(d.id, true);
    expect(renders).toHaveLength(2);
    const second = (await reload(d.id)).video!;
    expect(second.r2Key).not.toBe(first.r2Key);
    expect(second.lens).toBe('psychology');
    expect(await storage.list(`users/${d.userId}/dreams/${d.id}/video-`)).toEqual([second.r2Key]);
  });

  it('a video made before videos were recorded is adopted, not rendered again', async () => {
    const d = await dream({ image: 'ready', audio: 'ready' });
    const key = `users/${d.userId}/dreams/${d.id}/video-0123456789abcdef.mp4`;
    await storage.put(key, Buffer.from('mp4'), 'video/mp4');
    await videos().render(d.id, true);
    expect(renders).toHaveLength(0);
    expect((await reload(d.id)).video).toMatchObject({ r2Key: key, lens: 'psychology' });
    expect(queue.added.filter((j) => j.queue === 'push')).toHaveLength(0);
  });

  it.skipIf(!hasFfmpeg)(
    'burns a real MP4 with ffmpeg',
    async () => {
      const renderer = new VideoRenderer(app.get(AppConfigService));
      const image = readFileSync(join(__dirname, '../assets/library/falling.webp'));
      const audio = execFileSync('ffmpeg', [
        '-loglevel',
        'error',
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=440:duration=2',
        '-f',
        'mp3',
        'pipe:1',
      ]);
      const { mp4, durationSec } = await renderer.render({
        image,
        audio,
        words: [
          { word: 'A', startSec: 0, endSec: 0.5 },
          { word: 'test.', startSec: 0.6, endSec: 1.6 },
        ],
        audioSec: 2,
      });
      expect(durationSec).toBe(2.8);
      expect(mp4.subarray(4, 8).toString()).toBe('ftyp');
    },
    60_000,
  );

  it.skipIf(!hasFfmpeg)(
    'mixes music under the voice, looped when short, for the whole video',
    async () => {
      const dir = mkdtempSync(join(tmpdir(), 'dreamer-music-test-'));
      const tone = (seconds: number) =>
        execFileSync('ffmpeg', [
          '-loglevel',
          'error',
          '-f',
          'lavfi',
          '-i',
          `sine=frequency=330:duration=${seconds}`,
          '-f',
          'mp3',
          'pipe:1',
        ]);
      const musicPath = join(dir, 'music.mp3');
      writeFileSync(musicPath, tone(1));
      const renderer = new VideoRenderer(app.get(AppConfigService));
      const { mp4 } = await renderer.render({
        image: readFileSync(join(__dirname, '../assets/library/falling.webp')),
        audio: tone(2),
        words: [],
        audioSec: 2,
        music: { path: musicPath, offsetSec: 0, loop: true, volume: 0.2 },
      });
      const out = join(dir, 'out.mp4');
      writeFileSync(out, mp4);
      const audioSec = Number(
        execFileSync('ffprobe', [
          '-v',
          'error',
          '-select_streams',
          'a',
          '-show_entries',
          'stream=duration',
          '-of',
          'csv=p=0',
          out,
        ]).toString(),
      );
      expect(audioSec).toBeGreaterThan(2.7);
      rmSync(dir, { recursive: true, force: true });
    },
    60_000,
  );
});
