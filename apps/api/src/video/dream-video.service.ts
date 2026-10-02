import { createHash } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { DreamVideo, Emotion, Lens } from '@dreamer/shared';
import type {
  DreamAudio as AudioRow,
  DreamImage as ImageRow,
  DreamVideo as VideoRow,
} from '@prisma/client';
import { AppConfigService } from '../config/app-config.service';
import { PrismaService } from '../prisma/prisma.service';
import type { PushJob } from '../push/push.service';
import { QUEUE, jobId } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import { RedisService } from '../redis/redis.service';
import { OBJECT_STORAGE, storageKeys, type ObjectStorage } from '../storage/object-storage';
import { ProfileService } from '../users/profile.service';
import { VIDEO_SIZE, type TimedWord } from './captions';
import { MusicLibrary } from './music';
import { VIDEO_TAIL_SEC, VideoRenderer } from './video-renderer';

/**
 * Bump when the look changes (captions, camera, music): new videos get it.
 * A dream's video, once made, is never re-rendered for it.
 */
export const VIDEO_TEMPLATE_VERSION = 'v6';
export const DREAM_VIDEO_JOB = 'render';
export interface DreamVideoJob {
  dreamId: string;
}
/**
 * A dream's first video pushes "ready" only while the dream is this fresh: a
 * dream opened later (a video made for an old dream, a new template) is not news.
 */
const PUSH_WITHIN_MS = 60 * 60_000;
/** A video that failed every attempt is not tried again for this long (same inputs). */
const FAILED_TTL_SEC = 7 * 24 * 3600;

interface DreamForVideo {
  id: string;
  userId: string;
  createdAt: Date;
  /** Picks the music. */
  emotions: Emotion[];
  interpretation: { safetyFlag: boolean } | null;
  images: ImageRow[];
  audio: AudioRow[];
  video: VideoRow | null;
}

type Plan =
  | { state: 'none' }
  | { state: 'waiting' | 'failed'; lens: Lens | null }
  | { state: 'ready'; image: ImageRow; audio: AudioRow; lens: Lens; hash: string; key: string };

/**
 * The dream video: the dream image with a slow camera move, the voice-over of
 * the main lens, music and word-by-word captions (VideoRenderer). The image and
 * the voice-over each queue a render when they are ready; the render runs once
 * both are. Once made, the video is fixed (`dream_videos`): a new voice, main
 * lens, model or template never re-renders it. The one exception is an image
 * the user regenerates - the video follows it, read by the same voice-over.
 */
@Injectable()
export class DreamVideoService {
  private readonly logger = new Logger(DreamVideoService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
    private readonly redis: RedisService,
    private readonly profiles: ProfileService,
    private readonly renderer: VideoRenderer,
    private readonly music: MusicLibrary,
    private readonly config: AppConfigService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  /** What the video of a dream would be made of now. */
  plan(dream: DreamForVideo, mainLens: Lens): Plan {
    if (!dream.interpretation || dream.interpretation.safetyFlag) return { state: 'none' };
    const images = [...dream.images].sort((a, b) => b.version - a.version);
    const image = images.find((i) => i.status === 'ready' && i.r2Key);
    // The main lens if it is voiced, else the voice-over the dream already has.
    const voiced = dream.audio.filter((a) => a.status === 'ready' && a.r2Key && a.durationSec);
    const audio = voiced.find((a) => a.lens === mainLens) ?? voiced[0];
    const lens = audio?.lens ?? null;
    if (!image || !audio) {
      const imageFailed = !image && images.length > 0 && images.every((i) => i.status === 'failed');
      const audioFailed =
        !audio && dream.audio.length > 0 && dream.audio.every((a) => a.status === 'failed');
      return { state: imageFailed || audioFailed ? 'failed' : 'waiting', lens };
    }
    const hash = createHash('sha256')
      .update(JSON.stringify([VIDEO_TEMPLATE_VERSION, image.r2Key, audio.r2Key]))
      .digest('hex')
      .slice(0, 16);
    return {
      state: 'ready',
      image,
      audio,
      lens: audio.lens,
      hash,
      key: storageKeys.dreamVideo(dream.userId, dream.id, hash),
    };
  }

  /** The newest ready image: the video is made of it. */
  private currentImage(dream: DreamForVideo): ImageRow | undefined {
    return [...dream.images]
      .sort((a, b) => b.version - a.version)
      .find((i) => i.status === 'ready' && i.r2Key);
  }

  /** The `video` of a dream's detail: ready with a URL, pending, failed or null. */
  async status(dream: DreamForVideo, mainLens: Lens): Promise<DreamVideo | null> {
    if (!dream.interpretation || dream.interpretation.safetyFlag) return null;
    const made = dream.video;
    if (made) {
      // A regenerated image: the new video is queued, the made one plays until it is ready.
      const image = this.currentImage(dream);
      if (image && image.id !== made.imageId) await this.request(dream.id, `image-${image.id}`);
      return {
        status: 'ready',
        url: await this.storage.url(made.r2Key),
        durationSec: made.durationSec,
        lens: made.lens,
        ...VIDEO_SIZE,
      };
    }
    const plan = this.plan(dream, mainLens);
    if (plan.state === 'none') return null;
    const base = { url: null, durationSec: null, lens: plan.lens, ...VIDEO_SIZE };
    if (plan.state !== 'ready')
      return { ...base, status: plan.state === 'failed' ? 'failed' : 'pending' };
    const failed = await this.redis.client.exists(`video:failed:${plan.hash}`);
    // Inputs ready but no video yet: the job may be queued or lost. One job per hash, however
    // often the app asks.
    if (!failed) await this.request(dream.id, plan.hash);
    return { ...base, status: failed ? 'failed' : 'pending' };
  }

  /** Called when the image or a voice-over of the dream is ready. */
  async request(dreamId: string, reason: string): Promise<void> {
    await this.queue.add<DreamVideoJob>(
      QUEUE.DREAM_VIDEO,
      DREAM_VIDEO_JOB,
      { dreamId },
      { jobId: jobId('video', dreamId, reason) },
    );
  }

  private async load(dreamId: string): Promise<DreamForVideo | null> {
    return this.prisma.dream.findUnique({
      where: { id: dreamId },
      select: {
        id: true,
        userId: true,
        createdAt: true,
        emotions: true,
        interpretation: { select: { safetyFlag: true } },
        images: true,
        audio: true,
        video: true,
      },
    });
  }

  /**
   * The job: make the dream's video unless it has one. A made video is kept -
   * re-rendered only when the user regenerated the image, with the voice-over
   * it was made with.
   */
  async render(dreamId: string, finalAttempt: boolean): Promise<void> {
    const dream = await this.load(dreamId);
    if (!dream) return;
    const made = dream.video;
    const lens = made?.lens ?? (await this.profiles.preferredLens(dream.userId));
    const plan = this.plan(dream, lens);
    if (plan.state !== 'ready') return;
    if (made && made.imageId === plan.image.id) return;
    const prefix = storageKeys.dreamPrefix(dream.userId, dream.id);
    const existing = await this.storage.list(`${prefix}video-`);
    if (!made && existing.length > 0) {
      // A video made before videos were recorded: adopt it, never re-render it.
      await this.prisma.dreamVideo.create({
        data: {
          dreamId: dream.id,
          r2Key: existing.includes(plan.key) ? plan.key : existing[0]!,
          durationSec: this.durationOf(plan.audio),
          lens: plan.lens,
          imageId: plan.image.id,
        },
      });
      return;
    }
    try {
      const [image, audio] = await Promise.all([
        this.storage.get(plan.image.r2Key!),
        this.storage.get(plan.audio.r2Key!),
      ]);
      if (!image || !audio) throw new Error('image or voice-over missing in storage');
      const audioSec = plan.audio.durationSec!;
      // Seeded by the video's hash: random across dreams, the same track on every retry.
      const music = await this.music.cut(plan.hash, dream.emotions, audioSec + VIDEO_TAIL_SEC);
      const { mp4 } = await this.renderer.render({
        image,
        audio,
        words: (plan.audio.wordTimings as TimedWord[] | null) ?? [],
        audioSec,
        music: music ? { ...music, volume: this.config.get('VIDEO_MUSIC_VOLUME') } : undefined,
      });
      await this.storage.put(plan.key, mp4, 'video/mp4');
      const row = {
        r2Key: plan.key,
        durationSec: this.durationOf(plan.audio),
        lens: plan.lens,
        imageId: plan.image.id,
      };
      await this.prisma.dreamVideo.upsert({
        where: { dreamId: dream.id },
        create: { dreamId: dream.id, ...row },
        update: row,
      });
      for (const old of existing) if (old !== plan.key) await this.storage.delete(old);
      // The dream's first video, minutes after it was told: tell the user (the second push of a
      // dream, after "interpretation ready"). One job per dream, however often this runs.
      if (!made && Date.now() - dream.createdAt.getTime() < PUSH_WITHIN_MS)
        await this.queue.add<PushJob>(
          QUEUE.PUSH,
          'video_ready',
          { userId: dream.userId, dreamId: dream.id, type: 'video_ready' },
          { jobId: jobId('push', 'video', dream.id) },
        );
      this.logger.log(
        `Video of dream ${dream.id} stored (${plan.lens}, ${music ? `music ${music.path.split('_').slice(-1)[0]}` : 'no music'})`,
      );
    } catch (error) {
      this.logger.warn(`Video of dream ${dream.id} failed: ${(error as Error).message}`);
      if (finalAttempt)
        await this.redis.client.set(`video:failed:${plan.hash}`, '1', 'EX', FAILED_TTL_SEC);
      throw error;
    }
  }

  private durationOf(audio: AudioRow): number {
    return Math.round((audio.durationSec! + VIDEO_TAIL_SEC) * 100) / 100;
  }
}
