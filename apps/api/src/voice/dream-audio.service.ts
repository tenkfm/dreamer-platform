import { createHash } from 'node:crypto';
import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { DreamAudio as AudioRow, KieTask, Lens } from '@prisma/client';
import { WordTimingSchema, type DreamAudio } from '@dreamer/shared';
import { z } from 'zod';
import type { KieTaskInfo } from '../ai/kie/kie.client';
import { KieTasksService, type KieTaskHandler } from '../ai/kie/kie-tasks.service';
import { AiUsageService } from '../ai/ai-usage.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { AppException } from '../common/errors/app-exception';
import { StoredContentSchema } from '../dreams/dream.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { OBJECT_STORAGE, storageKeys, type ObjectStorage } from '../storage/object-storage';
import { TtsService, type Voiced } from './tts.service';

export const TTS_LENS_JOB = 'lens';

const Timings = z.array(WordTimingSchema);

/**
 * The voice-over of one lens of one dream, cached: the main lens is voiced
 * right after the interpretation (so "Listen" plays at once), the others on
 * request. A row per (dream, lens); its `textHash` covers the text, voice and
 * model, so the same text is never voiced twice and a changed one never plays
 * stale audio.
 */
@Injectable()
export class DreamAudioService implements KieTaskHandler, OnModuleInit {
  private readonly logger = new Logger(DreamAudioService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly kie: KieTasksService,
    private readonly tts: TtsService,
    private readonly usage: AiUsageService,
    private readonly analytics: AnalyticsService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  onModuleInit(): void {
    this.kie.register('tts', this);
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
    const hash = createHash('sha256')
      .update(`${this.tts.voice}|${this.tts.model}|${text}`)
      .digest('hex');
    return { userId: dream.userId, text, hash };
  }

  async row(dreamId: string, lens: Lens): Promise<AudioRow | null> {
    return this.prisma.dreamAudio.findUnique({ where: { dreamId_lens: { dreamId, lens } } });
  }

  /** Is this lens already voiced (or being voiced) for its current text? */
  async cached(dreamId: string, lens: Lens): Promise<AudioRow | null> {
    const row = await this.row(dreamId, lens);
    if (!row || row.status === 'failed') return null;
    const { hash } = await this.lensText(dreamId, lens);
    return row.textHash === hash ? row : null;
  }

  /**
   * Makes sure the lens is voiced: returns the cached row, or starts the
   * synthesis (kie.ai; ElevenLabs directly when kie.ai cannot start). On the
   * last attempt a failure fails the row instead of leaving it pending.
   */
  async prepare(dreamId: string, lens: Lens, finalAttempt = true): Promise<AudioRow> {
    const { userId, text, hash } = await this.lensText(dreamId, lens);
    const existing = await this.row(dreamId, lens);
    if (existing && existing.textHash === hash && existing.status !== 'failed') {
      // A pending row whose task never started (a crash between the two writes) starts now.
      if (existing.status === 'ready' || existing.providerTaskId) return existing;
    }
    const pending = {
      status: 'pending' as const,
      provider: this.kie.client.mock ? 'mock' : 'kie',
      voiceId: this.tts.voice,
      textHash: hash,
      providerTaskId: null,
      error: null,
      createdAt: new Date(),
      completedAt: null,
    };
    const row = await this.prisma.dreamAudio.upsert({
      where: { dreamId_lens: { dreamId, lens } },
      create: { dreamId, lens, ...pending },
      update: pending,
    });
    try {
      const taskId = await this.tts.start(text, { userId, dreamId });
      return await this.prisma.dreamAudio.update({
        where: { id: row.id },
        data: { providerTaskId: taskId },
      });
    } catch (error) {
      this.logger.warn(`kie.ai voice-over could not start: ${(error as Error).message}`);
      if (this.tts.fallbackAvailable) return this.viaDirect(row, userId, text);
      if (finalAttempt) await this.fail(row, userId, 'start_failed');
      throw error;
    }
  }

  /** kie.ai finished: store the audio, or fall back to ElevenLabs directly. */
  async finished(task: KieTask, info: KieTaskInfo): Promise<void> {
    const row = await this.prisma.dreamAudio.findUnique({ where: { providerTaskId: task.id } });
    if (!row || row.status !== 'pending') return;
    const { userId, text, hash } = await this.lensText(row.dreamId, row.lens);
    if (hash !== row.textHash) return; // the text changed meanwhile; its own task is running

    if (info.state === 'success' && info.resultUrls[0]) {
      await this.store(row, userId, await this.tts.fromTask(text, info), false);
      return;
    }
    this.logger.warn(`kie.ai voice-over failed (${info.failCode ?? 'no result'})`);
    if (this.tts.fallbackAvailable) await this.viaDirect(row, userId, text);
    else await this.fail(row, userId, info.failCode ?? 'no_result');
  }

  private async viaDirect(row: AudioRow, userId: string, text: string): Promise<AudioRow> {
    try {
      const voiced = await this.tts.direct(text, { userId, dreamId: row.dreamId });
      return await this.store(row, userId, voiced, true);
    } catch (error) {
      this.logger.warn(`ElevenLabs fallback failed: ${(error as Error).message}`);
      return this.fail(row, userId, 'fallback_failed');
    }
  }

  private async store(
    row: AudioRow,
    userId: string,
    voiced: Voiced,
    usedFallback: boolean,
  ): Promise<AudioRow> {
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
    this.analytics.capture(userId, 'audio_ready', {
      lens: row.lens,
      latencyMs: Date.now() - row.createdAt.getTime(),
      costUsd: this.usage.cost(usedFallback ? this.tts.directModel : this.tts.model, {
        inputTokens: null,
        outputTokens: null,
        credits: null,
      }),
      usedFallback,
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
