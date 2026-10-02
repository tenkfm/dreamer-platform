import { DreamVideoService } from '../video/dream-video.service';
import { createHash } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { DreamAudio as AudioRow, Lens } from '@prisma/client';
import { WordTimingSchema, type DreamAudio } from '@dreamer/shared';
import { z } from 'zod';
import { AiUsageService } from '../ai/ai-usage.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { AppException } from '../common/errors/app-exception';
import { StoredContentSchema } from '../dreams/dream.mapper';
import type { FollowUpJobs } from '../interpretation/interpretation.service';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE, jobId } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import { OBJECT_STORAGE, storageKeys, type ObjectStorage } from '../storage/object-storage';
import { ProfileService } from '../users/profile.service';
import { TtsService, type Voiced } from './tts.service';

export const TTS_LENS_JOB = 'lens';

const Timings = z.array(WordTimingSchema);

/**
 * The voice-over of one lens of one dream, cached: the main lens is voiced
 * right after the interpretation (so "Listen" plays at once), the others on
 * request. A row per (dream, lens); once ready it is final - a new voice or
 * model never voices a dream again. Its `textHash` (text, voice, model) names
 * the file and tells a pending job from a stale one. A dream keeps the voice it
 * was first voiced in (`voiceOf`). HTTP only marks a row pending and queues it; the `tts` queue
 * does the synthesis (ElevenLabs, a few seconds).
 */
@Injectable()
export class DreamAudioService {
  private readonly logger = new Logger(DreamAudioService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tts: TtsService,
    private readonly queue: QueueService,
    private readonly usage: AiUsageService,
    private readonly analytics: AnalyticsService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
    private readonly videos: DreamVideoService,
    private readonly profiles: ProfileService,
  ) {}

  /**
   * The provider voice a dream is read in: the one it was first voiced in, so
   * its lenses (and its video) keep one voice after the user picks another;
   * a dream not voiced yet takes the user's current voice.
   */
  private async voiceOf(dreamId: string, userId: string): Promise<string> {
    const voiced = await this.prisma.dreamAudio.findFirst({
      where: { dreamId, status: 'ready', provider: 'elevenlabs', voiceId: { not: null } },
      orderBy: { createdAt: 'asc' },
      select: { voiceId: true },
    });
    if (voiced?.voiceId && this.tts.model !== 'mock-voice') return voiced.voiceId;
    return this.tts.voiceOf(await this.profiles.voice(userId));
  }

  private async lensText(dreamId: string, lens: Lens) {
    const dream = await this.prisma.dream.findUnique({
      where: { id: dreamId },
      include: { interpretation: true },
    });
    // Deleted after the job was queued: an AppException, so the job ends
    // instead of retrying into the failed list (and the queue alert).
    if (!dream) throw new AppException('NOT_FOUND', 'Dream not found');
    if (dream.status !== 'ready' || !dream.interpretation)
      throw new AppException('CONFLICT', 'The dream has no interpretation yet');
    if (dream.interpretation.safetyFlag)
      throw new AppException('CONFLICT', 'This dream has no voice-over');
    const text = StoredContentSchema.parse(dream.interpretation.content).lenses[lens];
    const voice = await this.voiceOf(dreamId, dream.userId);
    const hash = createHash('sha256').update(`${voice}|${this.tts.model}|${text}`).digest('hex');
    return { userId: dream.userId, text, hash, voice };
  }

  async row(dreamId: string, lens: Lens): Promise<AudioRow | null> {
    return this.prisma.dreamAudio.findUnique({ where: { dreamId_lens: { dreamId, lens } } });
  }

  /**
   * Is this lens already voiced (or being voiced)? A ready voice-over is final:
   * the text of an interpretation never changes, and a new voice, model or
   * setting never voices a dream again (it would cost and change its video).
   */
  async cached(dreamId: string, lens: Lens): Promise<AudioRow | null> {
    const row = await this.row(dreamId, lens);
    if (!row || row.status === 'failed') return null;
    if (row.status === 'ready') return row;
    const { hash } = await this.lensText(dreamId, lens);
    return row.textHash === hash ? row : null;
  }

  private async markPending(
    dreamId: string,
    lens: Lens,
    hash: string,
    voice: string,
  ): Promise<AudioRow> {
    const pending = {
      status: 'pending' as const,
      provider: this.tts.model === 'mock-voice' ? 'mock' : 'elevenlabs',
      voiceId: voice,
      textHash: hash,
      providerTaskId: null,
      error: null,
      createdAt: new Date(),
      completedAt: null,
    };
    return this.prisma.dreamAudio.upsert({
      where: { dreamId_lens: { dreamId, lens } },
      create: { dreamId, lens, ...pending },
      update: pending,
    });
  }

  /**
   * POST /v1/dreams/:id/audio: the cached row, or a pending one with its job
   * queued. A pending row is answered as it is, so asking twice never voices twice.
   */
  async request(dreamId: string, lens: Lens): Promise<AudioRow> {
    const cached = await this.cached(dreamId, lens);
    if (cached) return cached;
    const { hash, voice } = await this.lensText(dreamId, lens);
    const row = await this.markPending(dreamId, lens, hash, voice);
    await this.queue.add<FollowUpJobs['tts']>(
      QUEUE.TTS,
      TTS_LENS_JOB,
      { dreamId, lens },
      // A failed attempt stays in the queue's history; a new request is a new job.
      { jobId: jobId('tts', dreamId, lens, Date.now()) },
    );
    return row;
  }

  /**
   * The `tts` job: voices the lens unless its current text already is. A
   * failure is retried by the queue; on the last attempt the row is failed, so
   * the app reads the lens with the system voice.
   */
  async prepare(dreamId: string, lens: Lens, finalAttempt = true): Promise<AudioRow> {
    const existing = await this.row(dreamId, lens);
    if (existing?.status === 'ready') return existing;
    const { userId, text, hash, voice } = await this.lensText(dreamId, lens);
    const row =
      existing?.status === 'pending' && existing.textHash === hash
        ? existing
        : await this.markPending(dreamId, lens, hash, voice);
    try {
      return await this.store(
        row,
        userId,
        await this.tts.synthesize(text, { userId, dreamId }, voice),
      );
    } catch (error) {
      this.logger.warn(`Voice-over failed: ${(error as Error).message}`);
      if (finalAttempt) await this.fail(row, userId, 'synthesis_failed');
      throw error;
    }
  }

  private async store(row: AudioRow, userId: string, voiced: Voiced): Promise<AudioRow> {
    const key = storageKeys.dreamAudio(userId, row.dreamId, row.lens, row.textHash);
    await this.storage.put(key, voiced.audio, 'audio/mpeg');
    if (row.r2Key && row.r2Key !== key) await this.storage.delete(row.r2Key);
    const ready = await this.prisma.dreamAudio.update({
      where: { id: row.id },
      data: {
        status: 'ready',
        provider: voiced.provider,
        r2Key: key,
        durationSec: voiced.durationSec,
        wordTimings: voiced.wordTimings,
        completedAt: new Date(),
      },
    });
    await this.videos.request(row.dreamId, `audio-${row.lens}-${row.textHash.slice(0, 12)}`);
    this.analytics.capture(userId, 'audio_ready', {
      lens: row.lens,
      latencyMs: Date.now() - row.createdAt.getTime(),
      costUsd: this.usage.cost(this.tts.model, {
        inputTokens: null,
        outputTokens: null,
        credits: null,
      }),
    });
    return ready;
  }

  private async fail(row: AudioRow, userId: string, reason: string): Promise<AudioRow> {
    const failed = await this.prisma.dreamAudio.update({
      where: { id: row.id },
      data: { status: 'failed', error: reason.slice(0, 500), completedAt: new Date() },
    });
    this.analytics.capture(userId, 'audio_failed', { lens: row.lens, reason: reason.slice(0, 60) });
    return failed;
  }

  async toDto(row: AudioRow): Promise<DreamAudio> {
    const ready = row.status === 'ready' && row.r2Key;
    return {
      lens: row.lens,
      status: row.status,
      url: ready ? await this.storage.url(row.r2Key!) : null,
      durationSec: ready ? row.durationSec : null,
      wordTimings: ready ? Timings.catch([]).parse(row.wordTimings) : [],
    };
  }
}
