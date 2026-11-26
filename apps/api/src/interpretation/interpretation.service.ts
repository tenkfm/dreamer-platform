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
  type ResearchReading,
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
import { openState, sealState, type DialogueState } from '../knowledge/dialogue-state';
import { KB_PROMPTS, KbDialogueService } from '../knowledge/kb-dialogue.service';
import { KbIndexService } from '../knowledge/kb-index.service';
import { describeTradition, traditionalSources } from '../knowledge/tradition';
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

/** The research reading's plain text as a lens for older apps: whole sentences, within the lens bounds. */
export function lensFromReading(plain: string): string | null {
  const sentences = plain.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [plain];
  let text = '';
  for (const sentence of sentences) {
    if (wordCount(text + sentence) > 140) break;
    text += sentence;
  }
  text = text.trim();
  return wordCount(text) >= 35 ? text : null;
}

type ResearchOutcome =
  | { kind: 'asked' }
  | { kind: 'none' }
  | {
      kind: 'read';
      /** Written alongside the one-shot interpretation, so not awaited here. */
      reading: ReturnType<KbDialogueService['reading']>;
      rounds: number;
      costUsd: number;
      /** Library symbols the facts found - the dictionary matches them too. */
      symbols: string[];
    };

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
    private readonly kbIndex: KbIndexService,
    private readonly kbDialogue: KbDialogueService,
  ) {}

  /**
   * The research part of a run (INTERPRET_KB=on, BE-17): facts once, then a search
   * with everything known so far; a dream created with dialogue may stop here with
   * questions (at most KB_MAX_ROUNDS rounds), otherwise the reading is written. A
   * crisis or an empty knowledge base leaves the reading to the usual path.
   */
  private async research(
    dream: { id: string; userId: string; text: string; dialogue: boolean },
    details: DreamDetails | null,
  ): Promise<ResearchOutcome> {
    const ctx = { userId: dream.userId, dreamId: dream.id };
    const row = await this.prisma.dreamDialogue.findUnique({ where: { dreamId: dream.id } });
    let state: DialogueState;
    let round = row?.round ?? 0;
    let costUsd = 0;
    if (row) state = openState(this.cipher, row.state);
    else {
      const known = details
        ? [
            `Feelings marked: ${details.emotions.join(', ') || 'none'}. Has this dream come before: ${details.recurrence}. About someone specific: ${details.someoneSpecific ? 'yes' : 'no'}.`,
          ]
        : [];
      const facts = await this.kbDialogue.facts(dream.text, known, ctx);
      costUsd += facts.costUsd;
      state = { facts: facts.facts, known, pending: null };
    }
    if (state.facts.crisis || looksLikeCrisis(dream.text)) return { kind: 'none' };

    const cards = await this.kbIndex.search(
      [state.facts.summary, ...state.known].join(' '),
      { topics: state.facts.topics, symbols: state.facts.symbols, known: state.facts.known },
      this.config.get('KB_TOP_K'),
      ctx,
    );
    if (!cards.length) return { kind: 'none' };
    await this.setStep(dream.id, 2);

    if (dream.dialogue && round < this.config.get('KB_MAX_ROUNDS')) {
      const next = await this.kbDialogue.next(
        state.facts,
        state.known,
        cards,
        round + 1,
        this.config.get('KB_MAX_ROUNDS'),
        ctx,
      );
      costUsd += next.costUsd;
      if (next.questions.length) {
        round += 1;
        const waiting: DialogueState = { ...state, pending: { round, questions: next.questions } };
        const sealed = sealState(this.cipher, waiting);
        await this.prisma.dreamDialogue.upsert({
          where: { dreamId: dream.id },
          create: { dreamId: dream.id, round, state: sealed },
          update: { round, state: sealed },
        });
        await this.prisma.dream.updateMany({
          where: { id: dream.id, status: 'analyzing' },
          data: { status: 'awaiting_answers' },
        });
        const questions = next.questions.map(({ id, text, options }) => ({ id, text, options }));
        await this.events.publish(dream.id, { type: 'questions', round, questions });
        this.analytics.capture(dream.userId, 'dream_questions_asked', {
          round,
          questions: questions.length,
        });
        return { kind: 'asked' };
      }
    }
    if (!row) {
      // Kept for a retry: a failed reading starts again from the same facts and answers.
      const sealed = sealState(this.cipher, state);
      await this.prisma.dreamDialogue.create({ data: { dreamId: dream.id, round, state: sealed } });
    }
    await this.setStep(dream.id, 3);
    const reading = this.kbDialogue.reading(dream.text, state.known, cards, ctx);
    // Awaited by the caller; a rejection here must not go unhandled in between.
    reading.catch(() => undefined);
    return { kind: 'read', reading, rounds: round, costUsd, symbols: state.facts.symbols };
  }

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
      const research: ResearchOutcome =
        this.config.get('INTERPRET_KB') === 'on'
          ? await this.research(dream, details)
          : { kind: 'none' };
      // Questions are waiting: this run ends; the answers queue the next one.
      if (research.kind === 'asked') return;
      // Counts for the dream profile (BE-17.7), alongside the rest; never for a crisis.
      const codes =
        this.config.get('INTERPRET_KB') === 'on' && !looksLikeCrisis(dream.text)
          ? this.kbDialogue
              .codes(dream.text, { userId: dream.userId, dreamId })
              .catch((error: Error) => {
                this.logger.warn(`Dream codes failed: ${error.message}`);
                return null;
              })
          : Promise.resolve(null);

      for (const [step, afterMs] of STEP_TIMERS_MS)
        timers.push(setTimeout(() => void this.setStep(dreamId, step), afterMs));

      const ctx = { kind: 'interpret' as const, userId: dream.userId, dreamId };
      // With the knowledge base the dictionary grounds Dream book and Spiritual, and the
      // research reading replaces Psychology: a separately streamed lens would miss both.
      const kbOn = this.config.get('INTERPRET_KB') === 'on';
      const tradition =
        kbOn && !looksLikeCrisis(dream.text)
          ? await this.kbIndex.tradition(
              dream.text,
              research.kind === 'read' ? research.symbols : [],
            )
          : [];
      vars.tradition = describeTradition(tradition);
      const streamMain = this.config.get('LLM_STREAM_MAIN_LENS') && !kbOn;
      const streaming = streamMain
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
      const prompt = this.prompts.render(
        'interpret',
        vars,
        kbOn ? this.config.get('PROMPT_VERSION_INTERPRET_KB') : undefined,
      );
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
      let researchCost = 0;
      let researchSources: number | undefined;
      let researchReading: ResearchReading | null = null;
      if (research.kind === 'read') {
        const written = await research.reading.catch((error: Error) => {
          // The usual Psychology lens stays; the dream is still read.
          this.logger.warn(`Research reading failed: ${error.message}`);
          return null;
        });
        researchCost = research.costUsd + (written?.costUsd ?? 0);
        if (written) {
          researchReading = written.reading;
          researchSources = written.reading.sources.length;
          const lens = lensFromReading(written.plain);
          if (lens) content.lenses.psychology = lens;
        }
      }
      content.safetyFlag = content.safetyFlag || looksLikeCrisis(dream.text);
      const dreamCodes = content.safetyFlag ? null : await codes;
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
            promptVersion: researchReading
              ? `${prompt.version}+kb-reading/${KB_PROMPTS.reading}`
              : prompt.version,
            provider: structured.provider,
            model: structured.model,
            content: {
              lenses: content.lenses,
              forYou: content.forYou,
              imagePrompt: content.imagePrompt,
              ...(researchReading ? { research: researchReading } : {}),
              ...(tradition.length ? { traditionalSources: traditionalSources(tradition) } : {}),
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
          data: {
            title: content.title,
            status: 'ready',
            analysisStep: 4,
            errorCode: null,
            ...(dreamCodes ? { codes: dreamCodes } : {}),
          },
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
        costUsd: structured.costUsd + (streamed?.costUsd ?? 0) + researchCost,
        usedFallback: structured.usedFallback,
        safetyFlag: content.safetyFlag,
        mainLens,
        ...(research.kind === 'read'
          ? { researchSources: researchSources ?? 0, questionRounds: research.rounds }
          : {}),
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
