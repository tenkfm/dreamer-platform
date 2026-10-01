import { Inject, Injectable, Logger } from '@nestjs/common';
import type { AiKind, KieTask } from '@prisma/client';
import { AppConfigService } from '../../config/app-config.service';
import { PrismaService } from '../../prisma/prisma.service';
import { QUEUE, type QueueName, jobId } from '../../queue/queue.constants';
import { QueueService } from '../../queue/queue.service';
import { RedisService } from '../../redis/redis.service';
import { AiUsageService } from '../ai-usage.service';
import { KIE_CLIENT, type KieClient, type KieTaskInfo } from './kie.client';

export type KieTaskKind = 'image' | 'tts';

/** Receives a finished task (success or fail) - exactly once, unless it throws. */
export interface KieTaskHandler {
  finished(task: KieTask, info: KieTaskInfo): Promise<void>;
}

/** The job name of a status check, in the queue of the task's kind. */
export const KIE_POLL_JOB = 'kie-poll';
export interface KiePollJob {
  taskId: string;
}

const QUEUE_OF: Record<KieTaskKind, QueueName> = {
  image: QUEUE.DREAM_IMAGE,
  tts: QUEUE.TTS,
};

const LOCK_TTL_MS = 120_000;

/**
 * The life of a kie.ai task: created, then finished by the callback or by
 * polling - whichever comes first. The callback only says "look now"; the
 * result is always read back from kie.ai's API, so a forged callback cannot
 * inject a file. A lock per task and the `pending` state make finishing
 * happen once; if the handler fails (a download), the task stays pending and
 * the next check tries again, until the timeout fails it.
 */
@Injectable()
export class KieTasksService {
  private readonly logger = new Logger(KieTasksService.name);
  private readonly handlers = new Map<string, KieTaskHandler>();

  constructor(
    @Inject(KIE_CLIENT) readonly client: KieClient,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly queue: QueueService,
    private readonly usage: AiUsageService,
    private readonly config: AppConfigService,
  ) {}

  register(kind: KieTaskKind, handler: KieTaskHandler): void {
    this.handlers.set(kind, handler);
  }

  private callbackUrl(): string | null {
    const url = this.config.get('KIE_CALLBACK_URL');
    const secret = this.config.get('KIE_CALLBACK_SECRET');
    if (!url || !secret) return null;
    const u = new URL(url);
    u.searchParams.set('secret', secret);
    return u.toString();
  }

  async start(task: {
    kind: KieTaskKind;
    model: string;
    input: Record<string, unknown>;
    userId: string | null;
    dreamId: string | null;
  }): Promise<string> {
    const callBackUrl = this.callbackUrl();
    const taskId = await this.client.createTask(task.model, task.input, callBackUrl);
    await this.prisma.kieTask.create({
      data: {
        id: taskId,
        kind: task.kind,
        model: task.model,
        userId: task.userId,
        dreamId: task.dreamId,
        resultUrls: [],
      },
    });
    // Without a callback (local, or not configured) polling starts at once.
    const firstCheckSec =
      callBackUrl && !this.client.mock ? this.config.get('KIE_POLL_AFTER_SEC') : 0;
    await this.schedulePoll(task.kind, taskId, firstCheckSec * 1000, 0);
    return taskId;
  }

  private schedulePoll(kind: KieTaskKind, taskId: string, delay: number, n: number) {
    return this.queue.add<KiePollJob>(
      QUEUE_OF[kind],
      KIE_POLL_JOB,
      { taskId },
      { jobId: jobId('kie-poll', taskId, n), delay, attempts: 1 },
    );
  }

  /** The callback: check this task now (in the queue - kie.ai wants a fast 200). */
  async onCallback(taskId: string): Promise<boolean> {
    const task = await this.prisma.kieTask.findUnique({ where: { id: taskId } });
    if (!task) return false;
    if (task.state === 'pending')
      await this.schedulePoll(task.kind as KieTaskKind, taskId, 0, Date.now());
    return true;
  }

  /** A poll job: finish the task if kie.ai has, else check again later or time it out. */
  async poll(taskId: string): Promise<void> {
    const task = await this.prisma.kieTask.findUnique({ where: { id: taskId } });
    if (!task || task.state !== 'pending') return;

    const timedOut =
      Date.now() - task.createdAt.getTime() > this.config.get('KIE_TASK_TIMEOUT_SEC') * 1000;
    let info: KieTaskInfo | null = null;
    try {
      info = await this.client.getTask(taskId);
    } catch (error) {
      this.logger.warn(`kie.ai status of ${taskId} failed: ${(error as Error).message}`);
    }
    if (info && info.state !== 'pending') {
      const done = await this.finish(task, info).catch((error: Error) => {
        this.logger.warn(`kie.ai task ${taskId} result not handled yet: ${error.message}`);
        return false;
      });
      if (done) return;
    }
    if (timedOut) {
      await this.finish(task, {
        taskId,
        state: 'fail',
        resultUrls: [],
        result: {},
        failCode: 'timeout',
        failMsg: `Not finished after ${this.config.get('KIE_TASK_TIMEOUT_SEC')} s`,
      });
      return;
    }
    const n = task.pollCount + 1;
    await this.prisma.kieTask.update({ where: { id: taskId }, data: { pollCount: n } });
    await this.schedulePoll(
      task.kind as KieTaskKind,
      taskId,
      this.config.get('KIE_POLL_EVERY_SEC') * 1000,
      n,
    );
  }

  /** true when this call (or an earlier one) finished the task. */
  private async finish(task: KieTask, info: KieTaskInfo): Promise<boolean> {
    const lockKey = `lock:kie:${task.id}`;
    if ((await this.redis.client.set(lockKey, '1', 'PX', LOCK_TTL_MS, 'NX')) !== 'OK') return false;
    try {
      const current = await this.prisma.kieTask.findUniqueOrThrow({ where: { id: task.id } });
      if (current.state !== 'pending') return true;
      const handler = this.handlers.get(task.kind);
      if (!handler) throw new Error(`No handler for kie.ai tasks of kind ${task.kind}`);
      await handler.finished(current, info);

      const finishedAt = new Date();
      await this.prisma.kieTask.update({
        where: { id: task.id },
        data: {
          state: info.state,
          failCode: info.failCode,
          failMsg: info.failMsg?.slice(0, 500) ?? null,
          resultUrls: info.resultUrls,
          finishedAt,
        },
      });
      // A task is billed once it ran, whatever came of it.
      await this.usage.record({
        kind: task.kind as AiKind,
        userId: task.userId,
        dreamId: task.dreamId,
        provider: this.client.mock ? 'mock' : 'kie',
        model: task.model,
        usage: { inputTokens: null, outputTokens: null, credits: info.credits ?? null },
        latencyMs: finishedAt.getTime() - task.createdAt.getTime(),
        success: info.state === 'success',
        errorCode: info.state === 'success' ? null : (info.failCode ?? 'failed'),
      });
      return true;
    } finally {
      await this.redis.client.del(lockKey);
    }
  }
}
