import { DreamVideoService } from '../video/dream-video.service';
import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  textLengthBucket,
  type AnswerDream,
  type CreateDream,
  type DreamDetail,
  type DreamList,
  type DreamListQuery,
  type UpdateDream,
  type DreamStatusResponse,
} from '@dreamer/shared';
import { AiLimitsService } from '../ai/limits/ai-limits.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { AppException, notFound } from '../common/errors/app-exception';
import { InsightsService } from '../insights/insights.service';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE, jobId } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import {
  DELETE_PREFIX_JOB,
  OBJECT_STORAGE,
  storageKeys,
  type DeletePrefixJob,
  type ObjectStorage,
} from '../storage/object-storage';
import { PaywallService } from '../subscriptions/paywall.service';
import { ProfileService } from '../users/profile.service';
import { openState, pendingQuestions, sealState } from '../knowledge/dialogue-state';
import { DREAM_RELATIONS, toDreamDetail, toDreamListItem } from './dream.mapper';
import { decodeCursor, encodeCursor, prefixQuery, reindexDream, snippetOf } from './dream-search';
import { DreamTextCipher } from './dream-text';

export const INTERPRET_JOB = 'interpret';
export interface InterpretJob {
  dreamId: string;
}
/** One job per run: a retry is a new run, so it gets a new id. */
export const interpretJobId = (dreamId: string, run: number) => jobId('interpret', dreamId, run);

@Injectable()
export class DreamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
    private readonly profiles: ProfileService,
    private readonly analytics: AnalyticsService,
    private readonly limits: AiLimitsService,
    private readonly paywall: PaywallService,
    private readonly insights: InsightsService,
    private readonly cipher: DreamTextCipher,
    private readonly videos: DreamVideoService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  /**
   * Creates the dream and queues its interpretation. Idempotent by clientId:
   * the app retries a POST that timed out, and the retry must return the
   * dream already created - not a second one, and not a second LLM bill.
   */
  async create(
    userId: string,
    input: CreateDream,
  ): Promise<{ dream: DreamDetail; created: boolean }> {
    const existing = await this.prisma.dream.findUnique({
      where: { userId_clientId: { userId, clientId: input.clientId } },
    });
    if (existing) return { dream: await this.detail(userId, existing.id), created: false };

    // Only a new dream is paid for: a replayed POST costs nothing and must not use up anything.
    const access = await this.paywall.authorizeInterpretation(userId);
    try {
      await this.limits.consume(userId, 'interpretations_per_day');
    } catch (error) {
      await this.paywall.refund(userId, access);
      throw error;
    }
    let dreamId: string;
    try {
      const dream = await this.prisma.dream.create({
        data: {
          userId,
          clientId: input.clientId,
          text: this.cipher.seal(input.text),
          emotions: input.details?.emotions ?? [],
          recurrence: input.details?.recurrence ?? null,
          someoneSpecific: input.details?.someoneSpecific ?? null,
          recordedAt: input.recordedAt ? new Date(input.recordedAt) : null,
          dialogue: input.dialogue ?? false,
        },
      });
      dreamId = dream.id;
      await reindexDream(this.prisma, dreamId, input.text);
      await this.insights.invalidate(userId);
    } catch (error) {
      // Two identical POSTs in flight: the other one created it.
      await this.limits.refund(userId, 'interpretations_per_day');
      await this.paywall.refund(userId, access);
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return this.create(userId, input);
      }
      throw error;
    }
    await this.queue.add<InterpretJob>(
      QUEUE.INTERPRET,
      INTERPRET_JOB,
      { dreamId },
      { jobId: interpretJobId(dreamId, 1) },
    );
    this.analytics.capture(userId, 'dream_created', {
      hasDetails: !!input.details,
      emotions: input.details?.emotions ?? [],
      textLength: textLengthBucket(input.text.length),
      viaStt: !!input.recordingId,
      free: access.free,
      paywallVariant: access.paywallVariant,
    });
    return { dream: await this.detail(userId, dreamId), created: true };
  }

  /**
   * The journal, newest first: keyset pages (stable while new dreams arrive),
   * optionally one emotion and a search. Ids come from one SQL query over the
   * GIN-indexed search vector; the rows are then loaded with their relations.
   */
  async list(userId: string, query: DreamListQuery): Promise<DreamList> {
    const tsquery = query.q ? prefixQuery(query.q) : null;
    if (query.q && !tsquery) return { items: [], nextCursor: null };
    const after = query.cursor ? decodeCursor(query.cursor) : null;
    const conditions = [
      Prisma.sql`d."userId" = ${userId}::uuid`,
      ...(query.emotion ? [Prisma.sql`${query.emotion}::"Emotion" = ANY(d."emotions")`] : []),
      ...(tsquery ? [Prisma.sql`d."search" @@ to_tsquery('english', ${tsquery})`] : []),
      ...(after
        ? [Prisma.sql`(d."createdAt", d."id") < (${after.createdAt}, ${after.id}::uuid)`]
        : []),
    ];
    // The page's ids and the user's zone do not depend on each other: one round trip, not two.
    const [rows, timeZone] = await Promise.all([
      this.prisma.$queryRaw<Array<{ id: string; createdAt: Date }>>`
        SELECT d."id", d."createdAt"
          FROM "dreams" d
         WHERE ${Prisma.join(conditions, ' AND ')}
         ORDER BY d."createdAt" DESC, d."id" DESC
         LIMIT ${query.limit + 1}`,
      this.profiles.timeZone(userId),
    ]);

    const pageRows = rows.slice(0, query.limit);
    const dreams = await this.prisma.dream.findMany({
      where: { id: { in: pageRows.map((r) => r.id) } },
      include: {
        symbols: { orderBy: { position: 'asc' } },
        images: { orderBy: { version: 'desc' } },
      },
    });
    const byId = new Map(dreams.map((d) => [d.id, d]));
    const items = await Promise.all(
      pageRows.map((r) => {
        const dream = byId.get(r.id)!;
        // The snippet is cut here: the database only holds the encrypted text.
        const snippet = query.q ? snippetOf(this.cipher.open(dream.text), query.q) : null;
        return toDreamListItem(dream, timeZone, (key) => this.storage.url(key), snippet);
      }),
    );
    const last = pageRows.at(-1);
    return {
      items,
      nextCursor: rows.length > query.limit && last ? encodeCursor(last.createdAt, last.id) : null,
    };
  }

  async detail(userId: string, dreamId: string): Promise<DreamDetail> {
    const dream = await this.prisma.dream.findFirst({
      where: { id: dreamId, userId },
      include: DREAM_RELATIONS,
    });
    if (!dream) throw notFound('Dream');
    const mainLens = await this.profiles.preferredLens(userId);
    return toDreamDetail(
      { ...dream, text: this.cipher.open(dream.text), notes: this.cipher.open(dream.notes) },
      mainLens,
      (key) => this.storage.url(key),
      await this.videos.status(dream, mainLens),
    );
  }

  /** PATCH: notes as the user types them, or their own title. */
  async update(userId: string, dreamId: string, patch: UpdateDream): Promise<DreamDetail> {
    const { count } = await this.prisma.dream.updateMany({
      where: { id: dreamId, userId },
      data: {
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.notes !== undefined ? { notes: this.cipher.seal(patch.notes) } : {}),
      },
    });
    if (count === 0) throw notFound('Dream');
    if (patch.title !== undefined) {
      const { text } = await this.prisma.dream.findUniqueOrThrow({
        where: { id: dreamId },
        select: { text: true },
      });
      await reindexDream(this.prisma, dreamId, this.cipher.open(text));
    }
    return this.detail(userId, dreamId);
  }

  /**
   * Deletes the dream and everything hanging off it (cascade), then its files
   * through the cleanup queue - retried, so a storage blip cannot leave them.
   */
  async remove(userId: string, dreamId: string): Promise<void> {
    const { count } = await this.prisma.dream.deleteMany({ where: { id: dreamId, userId } });
    if (count === 0) throw notFound('Dream');
    await this.insights.invalidate(userId);
    await this.queue.add<DeletePrefixJob>(
      QUEUE.CLEANUP,
      DELETE_PREFIX_JOB,
      { prefix: storageKeys.dreamPrefix(userId, dreamId) },
      {
        jobId: jobId('files', dreamId),
        attempts: 5,
        backoff: { type: 'exponential', delay: 5000 },
      },
    );
  }

  async status(userId: string, dreamId: string): Promise<DreamStatusResponse> {
    const dream = await this.prisma.dream.findFirst({
      where: { id: dreamId, userId },
      select: {
        id: true,
        status: true,
        analysisStep: true,
        title: true,
        errorCode: true,
        dialogueState: { select: { state: true } },
      },
    });
    if (!dream) throw notFound('Dream');
    return {
      id: dream.id,
      status: dream.status,
      analysisStep: dream.analysisStep,
      title: dream.title,
      errorCode: dream.errorCode as DreamStatusResponse['errorCode'],
      questions:
        dream.status === 'awaiting_answers' && dream.dialogueState
          ? pendingQuestions(openState(this.cipher, dream.dialogueState.state))
          : null,
    };
  }

  /**
   * The person's answers to the waiting questions (BE-17). Each answer becomes a
   * "Q: ... A: ..." line of the dialogue - a skip says "skipped" - and the reading
   * goes on. Idempotent: answers to a round that is no longer waiting change
   * nothing and return the current status.
   */
  async answer(userId: string, dreamId: string, input: AnswerDream): Promise<DreamStatusResponse> {
    const dream = await this.prisma.dream.findFirst({
      where: { id: dreamId, userId },
      select: { status: true, dialogueState: { select: { state: true, round: true } } },
    });
    if (!dream) throw notFound('Dream');
    const state = dream.dialogueState ? openState(this.cipher, dream.dialogueState.state) : null;
    if (
      dream.status !== 'awaiting_answers' ||
      !state?.pending ||
      state.pending.round !== input.round
    )
      return this.status(userId, dreamId);

    const given = new Map(input.answers.map((a) => [a.id, a.answer]));
    const lines = state.pending.questions.map(
      (q) => `Q: ${q.text} A: ${given.get(q.id) ?? 'skipped'}`,
    );
    const next = { ...state, known: [...state.known, ...lines], pending: null };
    const moved = await this.prisma.dream.updateMany({
      where: { id: dreamId, userId, status: 'awaiting_answers' },
      data: { status: 'analyzing' },
    });
    // Another request answered this round in the meantime.
    if (moved.count === 0) return this.status(userId, dreamId);
    await this.prisma.dreamDialogue.update({
      where: { dreamId },
      data: { state: sealState(this.cipher, next) },
    });
    await this.queue.add<InterpretJob>(
      QUEUE.INTERPRET,
      INTERPRET_JOB,
      { dreamId },
      { jobId: interpretJobId(dreamId, 100 + input.round) },
    );
    const answered = input.answers.filter((a) => a.answer !== null).length;
    this.analytics.capture(userId, 'dream_questions_answered', {
      round: input.round,
      asked: state.pending.questions.length,
      answered,
    });
    return this.status(userId, dreamId);
  }

  /** Runs a failed interpretation again. Only a failed dream can be retried. */
  async retry(userId: string, dreamId: string): Promise<DreamStatusResponse> {
    const reset = await this.prisma.dream.updateMany({
      where: { id: dreamId, userId, status: 'failed' },
      data: { status: 'analyzing', analysisStep: 0, errorCode: null },
    });
    if (reset.count === 0) {
      const exists = await this.prisma.dream.count({ where: { id: dreamId, userId } });
      if (!exists) throw notFound('Dream');
      throw new AppException('CONFLICT', 'Only a failed interpretation can be retried');
    }
    await this.queue.add<InterpretJob>(
      QUEUE.INTERPRET,
      INTERPRET_JOB,
      { dreamId },
      { jobId: interpretJobId(dreamId, Date.now()) },
    );
    return this.status(userId, dreamId);
  }
}
