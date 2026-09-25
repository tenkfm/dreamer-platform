import { createHash } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ShareCard } from '@dreamer/shared';
import { AppException } from '../common/errors/app-exception';
import { DreamsService } from '../dreams/dreams.service';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE, jobId } from '../queue/queue.constants';
import { QueueService } from '../queue/queue.service';
import { OBJECT_STORAGE, storageKeys, type ObjectStorage } from '../storage/object-storage';
import { BrowserService } from './browser.service';
import {
  oneLine,
  SHARE_CARD_SIZE,
  SHARE_CARD_TEMPLATE_VERSION,
  shareCardHtml,
} from './share-card.template';

export const SHARE_CARD_JOB = 'render';
export interface ShareCardJob {
  userId: string;
  dreamId: string;
}

interface CardPlan {
  title: string;
  line: string;
  imageKey: string | null;
  hash: string;
  key: string;
}

/**
 * The 9:16 card for Stories. Cached in R2 by a hash of what is on it (title,
 * line, image version, template): asking again is free, and a new image or
 * title makes a new card. Rendered in the share-card queue on a warm browser.
 */
@Injectable()
export class ShareCardService {
  private readonly logger = new Logger(ShareCardService.name);

  constructor(
    private readonly dreams: DreamsService,
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
    private readonly browser: BrowserService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  private async plan(userId: string, dreamId: string): Promise<CardPlan | 'image_pending'> {
    const dream = await this.dreams.detail(userId, dreamId); // 404 unless the user's
    if (dream.status !== 'ready' || !dream.interpretation)
      throw new AppException('CONFLICT', 'The dream has no interpretation yet');
    if (dream.interpretation.safetyFlag)
      throw new AppException('CONFLICT', 'This dream has no share card');
    const images = await this.prisma.dreamImage.findMany({
      where: { dreamId },
      orderBy: { version: 'desc' },
    });
    const ready = images.find((i) => i.status === 'ready' && i.r2Key);
    // The first image is still coming: the card waits for it.
    if (!ready && images[0]?.status === 'pending') return 'image_pending';

    const title = dream.title ?? 'A dream';
    const line = oneLine(dream.interpretation.lenses[dream.mainLens]);
    const imageKey = ready?.r2Key ?? null;
    const hash = createHash('sha256')
      .update(JSON.stringify([SHARE_CARD_TEMPLATE_VERSION, title, line, imageKey]))
      .digest('hex')
      .slice(0, 16);
    return { title, line, imageKey, hash, key: storageKeys.shareCard(userId, dreamId, hash) };
  }

  /** GET /v1/dreams/:id/share-card: the card, or null while it is being rendered. */
  async get(userId: string, dreamId: string): Promise<ShareCard | null> {
    const plan = await this.plan(userId, dreamId);
    if (plan === 'image_pending') return null;
    if ((await this.storage.list(plan.key)).includes(plan.key))
      return { url: await this.storage.url(plan.key), ...SHARE_CARD_SIZE };
    await this.queue.add<ShareCardJob>(
      QUEUE.SHARE_CARD,
      SHARE_CARD_JOB,
      { userId, dreamId },
      { jobId: jobId('share', dreamId, plan.hash) },
    );
    return null;
  }

  /** The job: render what the card shows now, store it, drop the older cards of the dream. */
  async render(userId: string, dreamId: string): Promise<void> {
    const plan = await this.plan(userId, dreamId).catch((error: unknown) => {
      // Deleted meanwhile, or no longer shareable: nothing to render.
      if (error instanceof AppException) return null;
      throw error;
    });
    if (!plan || plan === 'image_pending') return;
    if ((await this.storage.list(plan.key)).includes(plan.key)) return;

    const started = Date.now();
    const image = plan.imageKey ? await this.storage.get(plan.imageKey) : null;
    const png = await this.browser.screenshot(
      shareCardHtml({
        title: plan.title,
        line: plan.line,
        image: image ? `data:image/webp;base64,${image.toString('base64')}` : null,
      }),
      SHARE_CARD_SIZE.width,
      SHARE_CARD_SIZE.height,
    );
    await this.storage.put(plan.key, png, 'image/png');
    const prefix = storageKeys.dreamPrefix(userId, dreamId);
    for (const old of await this.storage.list(`${prefix}share-card-`))
      if (old !== plan.key) await this.storage.delete(old);
    this.logger.log(`Share card of dream ${dreamId} rendered in ${Date.now() - started} ms`);
  }
}
