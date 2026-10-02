import { Injectable, Logger } from '@nestjs/common';
import type { Lens } from '@prisma/client';
import {
  canonicalSymbol,
  INTERPRETATION_SCHEMA_VERSION,
  InterpretationContentSchema,
  interpretationQuality,
  wordCount,
  type DreamDetails,
  type DreamEvent,
  type InterpretationContent,
} from '@dreamer/shared';
import { AnalyticsService } from '../analytics/analytics.service';
import { LlmService } from '../ai/llm/llm.service';
import { promptVariables, type PastDream } from '../ai/prompts/interpretation-context';
import { PromptService } from '../ai/prompts/prompt.service';
import { looksLikeCrisis } from '../ai/prompts/safety';
import { AppConfigService } from '../config/app-config.service';
import { DreamEventsService } from '../dreams/dream-events.service';
import { DreamsService } from '../dreams/dreams.service';
import { reindexDream } from '../dreams/dream-search';
import { DreamTextCipher } from '../dreams/dream-text';
import { InsightsService } from '../insights/insights.service';
import { PrismaService } from '../prisma/prisma.service';
import type { PushType } from '../push/push.service';
import { QUEUE, jobId } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import { RedisService } from '../redis/redis.service';

/** The four steps of the Analysis screen, and when they advance while the LLM writes. */
const STEP_TIMERS_MS: Array<[step: number, afterMs: number]> = [
  [2, 1500],
  [3, 3500],
];
const LOCK_TTL_MS = 120_000;
const RECURRING_WINDOW_DAYS = 30;

export interface FollowUpJobs {
  image: { dreamId: string };
  tts: { dreamId: string; lens: Lens };
  push: { userId: string; dreamId: string; type: PushType };
}

/**
 * One interpretation run (queue `interpret`). Steps 0-4 are written to the
 * dream and published for the SSE stream; the main lens is streamed by its own
 * call while the full structured interpretation is written, and the streamed
 * text becomes the main lens of the result - what the person read on the
 * Analysis screen is what stays.
 */
@Injectable()
export class InterpretationService {
  private readonly logger = new Logger(InterpretationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmService,
    private readonly prompts: PromptService,
    private readonly events: DreamEventsService,
    private readonly dreams: DreamsService,
    private readonly queue: QueueService,
    private readonly redis: RedisService,
    private readonly analytics: AnalyticsService,
    private readonly config: AppConfigService,
    private readonly insights: InsightsService,
    private readonly cipher: DreamTextCipher,
  ) {}

  private async setStep(dreamId: string, step: number): Promise<void> {
    // Monotonic: a late timer never moves the screen backwards.
    const moved = await this.prisma.dream.updateMany({
      where: { id: dreamId, analysisStep: { lt: step }, status: 'analyzing' },
      data: { analysisStep: step },
    });
    if (moved.count) await this.events.publish(dreamId, { type: 'step', analysisStep: step });
  }

  private async history(
    userId: string,
    dreamId: string,
  ): Promise<{ history: PastDream[]; recurring: Array<{ keyword: string; count: number }> }> {
    const recent = await this.prisma.dream.findMany({
      where: { userId, status: 'ready', NOT: { id: dreamId } },
      orderBy: { createdAt: 'desc' },
      take: 3,
      select: {
        title: true,
        emotions: true,
        symbols: { select: { keyword: true }, orderBy: { position: 'asc' } },
      },
    });
    const since = new Date(Date.now() - RECURRING_WINDOW_DAYS * 86_400_000);
    const grouped = await this.prisma.dreamSymbol.groupBy({
      by: ['keyword'],
      where: { dream: { userId, status: 'ready', createdAt: { gte: since } } },
      _count: { dreamId: true },
      orderBy: { _count: { dreamId: 'desc' } },
      take: 5,
    });
    return {
      history: recent.map((d) => ({
        title: d.title,
        emotions: d.emotions,
        symbols: d.symbols.map((s) => s.keyword),
      })),
      recurring: grouped
        .filter((g) => g._count.dreamId >= 2)
        .map((g) => ({ keyword: g.keyword, count: g._count.dreamId })),
    };
  }

  /** Runs the interpretation. `finalAttempt`: mark the dream failed if this attempt fails. */
  async run(dreamId: string, finalAttempt: boolean): Promise<void> {
    const lockKey = `lock:interpret:${dreamId}`;
    const locked = await this.redis.client.set(lockKey, '1', 'PX', LOCK_TTL_MS, 'NX');
    if (locked !== 'OK') {
      this.logger.warn(`Dream ${dreamId} is already being interpreted - skipping the duplicate`);
      return;
    }
    const timers: NodeJS.Timeout[] = [];
    try {
      const stored = await this.prisma.dream.findUnique({ where: { id: dreamId } });
      if (!stored || stored.status !== 'analyzing') return;
      // Stored encrypted; the prompt needs what the person said.
      const dream = { ...stored, text: this.cipher.open(stored.text) };
      const started = Date.now();
      const profile = await this.prisma.profile.findUnique({ where: { userId: dream.userId } });
      const mainLens: Lens = profile?.preferredLens ?? 'psychology';
      await this.setStep(dreamId, 1);

      const { history, recurring } = await this.history(dream.userId, dreamId);
      const details: DreamDetails | null = dream.recurrence
        ? {
            emotions: dream.emotions,
            recurrence: dream.recurrence,
            someoneSpecific: dream.someoneSpecific ?? false,
          }
        : null;
      const vars = promptVariables({
        text: dream.text,
        mainLens,
        details,
        history,
        recurringSymbols: recurring,
      });
      for (const [step, afterMs] of STEP_TIMERS_MS)
        timers.push(setTimeout(() => void this.setStep(dreamId, step), afterMs));

      const ctx = { kind: 'interpret' as const, userId: dream.userId, dreamId };
      const streaming = this.config.get('LLM_STREAM_MAIN_LENS')
        ? this.llm
            .stream(
              this.prompts.render('interpret-main-lens', vars),
              (delta) => void this.events.publish(dreamId, { type: 'text', lens: mainLens, delta }),
              () =>
                void this.events.publish(dreamId, {
                  type: 'text',
                  lens: mainLens,
                  delta: '',
                  reset: true,
                }),
              ctx,
            )
            .catch(() => null)
        : Promise.resolve(null);
      const prompt = this.prompts.render('interpret', vars);
      const structured = await this.llm.structured(
        prompt,
        InterpretationContentSchema,
        'interpretation',
        ctx,
      );
      const streamed = await streaming;

      const content: InterpretationContent = structured.value;
      const streamedText = streamed?.value.trim();
      if (streamedText && wordCount(streamedText) >= 35 && wordCount(streamedText) <= 140)
        content.lenses[mainLens] = streamedText;
      content.safetyFlag = content.safetyFlag || looksLikeCrisis(dream.text);
      const quality = interpretationQuality(content);
      if (!quality.ok)
        this.logger.log(`Interpretation outside the length targets: ${quality.issues.join('; ')}`);

      const latencyMs = Date.now() - started;
      await this.prisma.$transaction([
        this.prisma.interpretation.upsert({
          where: { dreamId },
          update: {},
          create: {
            dreamId,
            schemaVersion: INTERPRETATION_SCHEMA_VERSION,
            promptVersion: prompt.version,
            provider: structured.provider,
            model: structured.model,
            content: {
              lenses: content.lenses,
              forYou: content.forYou,
              imagePrompt: content.imagePrompt,
            },
            safetyFlag: content.safetyFlag,
            latencyMs,
          },
        }),
        this.prisma.dreamSymbol.deleteMany({ where: { dreamId } }),
        this.prisma.dreamSymbol.createMany({
          // Keywords in one canonical form, so patterns across dreams add up.
          data: content.symbols.map((s, position) => ({
            dreamId,
            position,
            ...s,
            keyword: canonicalSymbol(s.keyword),
          })),
        }),
        this.prisma.dream.update({
          where: { id: dreamId },
          data: { title: content.title, status: 'ready', analysisStep: 4, errorCode: null },
        }),
        // Journal search now covers the title, symbols and interpretation too.
        reindexDream(this.prisma, dreamId, dream.text),
      ]);
      timers.forEach(clearTimeout);
      await this.insights.invalidate(dream.userId);
      await this.events.publish(dreamId, { type: 'step', analysisStep: 4 });
      await this.events.publish(dreamId, {
        type: 'ready',
        dream: await this.dreams.detail(dream.userId, dreamId),
      } satisfies DreamEvent);

      await this.followUps(dream.userId, dreamId, mainLens, content.safetyFlag);
      this.analytics.capture(dream.userId, 'interpretation_ready', {
        latencyMs,
        provider: structured.provider,
        model: structured.model,
        promptVersion: prompt.version.split('/')[1] ?? prompt.version,
        costUsd: structured.costUsd + (streamed?.costUsd ?? 0),
        usedFallback: structured.usedFallback,
        safetyFlag: content.safetyFlag,
        mainLens,
      });
    } catch (error) {
      timers.forEach(clearTimeout);
      if (finalAttempt) await this.fail(dreamId, error);
      throw error;
    } finally {
      await this.redis.client.del(lockKey);
    }
  }

  /**
   * After READY: the image and the main lens voice-over are generated ahead
   * (not for a crisis dream - the app shows the support screen instead), and a
   * push says it is ready.
   */
  private async followUps(
    userId: string,
    dreamId: string,
    mainLens: Lens,
    safetyFlag: boolean,
  ): Promise<void> {
    if (!safetyFlag) {
      await this.queue.add<FollowUpJobs['image']>(
        QUEUE.DREAM_IMAGE,
        'generate',
        { dreamId },
        { jobId: jobId('image', dreamId, 1) },
      );
      await this.queue.add<FollowUpJobs['tts']>(
        QUEUE.TTS,
        'lens',
        { dreamId, lens: mainLens },
        { jobId: jobId('tts', dreamId, mainLens) },
      );
    }
    await this.queue.add<FollowUpJobs['push']>(
      QUEUE.PUSH,
      'interpretation_ready',
      { userId, dreamId, type: 'interpretation_ready' },
      { jobId: jobId('push', 'ready', dreamId) },
    );
  }

  private async fail(dreamId: string, error: unknown): Promise<void> {
    const code =
      (error as { code?: string }).code === 'PROVIDER_UNAVAILABLE'
        ? 'PROVIDER_UNAVAILABLE'
        : 'DREAM_FAILED';
    const dream = await this.prisma.dream
      .update({ where: { id: dreamId }, data: { status: 'failed', errorCode: code } })
      .catch(() => null);
    await this.events.publish(dreamId, {
      type: 'error',
      code,
      message: 'We could not read this dream right now. Try again in a moment.',
    });
    if (dream) {
      const attempts = await this.prisma.aiUsage.count({
        where: { dreamId, kind: 'interpret', success: false },
      });
      this.analytics.capture(dream.userId, 'interpretation_failed', {
        errorCode: code,
        provider: this.llm.primary.name,
        attempts: Math.max(1, attempts),
      });
    }
  }
}
