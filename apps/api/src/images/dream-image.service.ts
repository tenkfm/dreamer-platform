import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { KieTask } from '@prisma/client';
import sharp from 'sharp';
import { AiUsageService } from '../ai/ai-usage.service';
import type { KieTaskInfo } from '../ai/kie/kie.client';
import { KieTasksService, type KieTaskHandler } from '../ai/kie/kie-tasks.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { AppConfigService } from '../config/app-config.service';
import { StoredContentSchema } from '../dreams/dream.mapper';
import type { FollowUpJobs } from '../interpretation/interpretation.service';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import { OBJECT_STORAGE, storageKeys, type ObjectStorage } from '../storage/object-storage';
import { IMAGE_WIDTHS, imageInput, styledImagePrompt } from './image-style';

export const IMAGE_GENERATE_JOB = 'generate';

/** Stand-in model name for local runs without KIE_IMAGE_MODEL. */
const MOCK_MODEL = 'mock-image';

/**
 * The dream image: started after the interpretation (queue dream-image),
 * generated at kie.ai, copied to R2 in three widths, then shown by the app -
 * the interpretation is already on screen, the image arrives into it.
 * Regeneration adds a version; the newest ready one is shown.
 */
@Injectable()
export class DreamImageService implements KieTaskHandler, OnModuleInit {
  private readonly logger = new Logger(DreamImageService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly kie: KieTasksService,
    private readonly queue: QueueService,
    private readonly usage: AiUsageService,
    private readonly analytics: AnalyticsService,
    private readonly config: AppConfigService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  onModuleInit(): void {
    this.kie.register('image', this);
  }

  private model(): string | null {
    const model = this.config.get('KIE_IMAGE_MODEL');
    if (model) return model;
    return this.kie.client.mock ? MOCK_MODEL : null;
  }

  /**
   * Starts a generation. Idempotent for the job that follows the
   * interpretation: a retried job finds the version it started.
   */
  async generate(dreamId: string, options: { regeneration?: boolean } = {}): Promise<void> {
    const dream = await this.prisma.dream.findUnique({
      where: { id: dreamId },
      include: { interpretation: true, images: { orderBy: { version: 'desc' }, take: 1 } },
    });
    if (!dream?.interpretation || dream.interpretation.safetyFlag) return;
    const latest = dream.images[0];
    if (!options.regeneration && latest) return;

    const model = this.model();
    if (!model) {
      this.logger.error('KIE_IMAGE_MODEL is not set - no dream images');
      return;
    }
    const { imagePrompt } = StoredContentSchema.parse(dream.interpretation.content);
    const image = await this.prisma.dreamImage.create({
      data: {
        dreamId,
        version: (latest?.version ?? 0) + 1,
        provider: this.kie.client.mock ? 'mock' : 'kie',
        model,
        prompt: styledImagePrompt(imagePrompt),
      },
    });
    try {
      const taskId = await this.kie.start({
        kind: 'image',
        model,
        input: imageInput(model, imagePrompt),
        userId: dream.userId,
        dreamId,
      });
      await this.prisma.dreamImage.update({
        where: { id: image.id },
        data: { providerTaskId: taskId },
      });
    } catch (error) {
      // The version would stay pending forever; the job's retry starts a new one.
      await this.prisma.dreamImage.delete({ where: { id: image.id } });
      throw error;
    }
  }

  /** kie.ai finished: copy the image into R2 in three widths, or record the failure. */
  async finished(task: KieTask, info: KieTaskInfo): Promise<void> {
    const image = await this.prisma.dreamImage.findUnique({
      where: { providerTaskId: task.id },
      include: { dream: { select: { userId: true } } },
    });
    if (!image || image.status !== 'pending') return;
    const regeneration = image.version > 1;
    const latencyMs = Date.now() - image.createdAt.getTime();

    const url = info.resultUrls[0];
    if (info.state !== 'success' || !url) {
      const reason = (info.failCode ?? 'no_result').slice(0, 60);
      await this.prisma.dreamImage.update({
        where: { id: image.id },
        data: {
          status: 'failed',
          error: `${reason}: ${info.failMsg ?? ''}`.slice(0, 500),
          completedAt: new Date(),
        },
      });
      this.analytics.capture(image.dream.userId, 'image_failed', { model: image.model, reason });
      return;
    }

    const { body } = await this.kie.client.download(url);
    const key = storageKeys.dreamImage(image.dream.userId, image.dreamId, image.version);
    const source = sharp(body).rotate();
    const full = await source
      .clone()
      .resize({ width: IMAGE_WIDTHS.full, withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer({ resolveWithObject: true });
    await this.storage.put(key, full.data, 'image/webp');
    for (const width of [IMAGE_WIDTHS.preview, IMAGE_WIDTHS.thumbnail]) {
      const small = await source.clone().resize({ width }).webp({ quality: 80 }).toBuffer();
      await this.storage.put(storageKeys.imageVariant(key, width), small, 'image/webp');
    }
    await this.prisma.dreamImage.update({
      where: { id: image.id },
      data: {
        status: 'ready',
        r2Key: key,
        width: full.info.width,
        height: full.info.height,
        completedAt: new Date(),
      },
    });
    await this.pruneVersions(image.dreamId);

    this.analytics.capture(image.dream.userId, 'image_ready', {
      latencyMs,
      model: image.model,
      costUsd: this.usage.cost(image.model, {
        inputTokens: null,
        outputTokens: null,
        credits: null,
      }),
      regeneration,
    });
    await this.queue.add<FollowUpJobs['push']>(
      QUEUE.PUSH,
      'image_ready',
      { userId: image.dream.userId, dreamId: image.dreamId, type: 'image_ready' },
      { jobId: `push:image:${image.dreamId}:${image.version}` },
    );
  }

  /** Keeps the newest ready version and the one before it (to go back); older files go. */
  private async pruneVersions(dreamId: string): Promise<void> {
    const ready = await this.prisma.dreamImage.findMany({
      where: { dreamId, status: 'ready' },
      orderBy: { version: 'desc' },
    });
    for (const old of ready.slice(2)) {
      if (old.r2Key) {
        await this.storage.delete(old.r2Key);
        for (const width of [IMAGE_WIDTHS.preview, IMAGE_WIDTHS.thumbnail])
          await this.storage.delete(storageKeys.imageVariant(old.r2Key, width));
      }
      await this.prisma.dreamImage.delete({ where: { id: old.id } });
    }
  }
}
