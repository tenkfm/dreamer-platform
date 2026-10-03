import { Inject, Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import type { RegisterDevice } from '@dreamer/shared';
import { z } from 'zod';
import { AnalyticsService } from '../analytics/analytics.service';
import { PrismaService } from '../prisma/prisma.service';
import { APNS_SENDER, type ApnsSender } from './apns.client';

/** `image_ready` is no longer sent (the video push took its place); kept for queued jobs. */
export type PushType = 'interpretation_ready' | 'video_ready' | 'image_ready';

export interface PushJob {
  userId: string;
  dreamId: string;
  type: PushType;
}

/** Just the lens texts: the push needs no other check of the stored interpretation. */
const LensesSchema = z.object({
  lenses: z.object({ psychology: z.string(), spiritual: z.string(), dreamBook: z.string() }),
});

/** How much of the interpretation the "ready" push shows: about three lines of a notification. */
export const PREVIEW_CHARS = 140;

/** The opening of a text, cut at a word, with an ellipsis when it goes on. */
export function opening(text: string, max = PREVIEW_CHARS): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max + 1);
  const atWord = cut.slice(0, Math.max(cut.lastIndexOf(' '), Math.floor(max * 0.6)));
  return `${atWord.replace(/[\s,;:.-]+$/, '')}…`;
}

/**
 * The fallback text of each push, and the whole text of the video push. The
 * "ready" push shows the opening of the interpretation instead (alertFor) -
 * a product decision (October 2026); the dream's own text and title never
 * leave the app, and a safety-flagged dream keeps the generic line.
 */
const ALERTS: Record<PushType, { title: string; body: string }> = {
  interpretation_ready: { title: 'Your dream is ready', body: 'Tap to read what it means.' },
  video_ready: { title: 'Your dream video is ready', body: 'Tap to watch it.' },
  image_ready: { title: 'Your dream has a picture', body: 'Tap to see it.' },
};

/**
 * Event pushes (the morning reminder is a local notification in the app):
 * the interpretation is ready, then the dream's video (image, voice-over and
 * music in one) is. Both use the dream as collapse id, so the video replaces
 * the first notification instead of adding a second one; in the foreground
 * the app does not show them.
 */
@Injectable()
export class PushService implements OnApplicationShutdown {
  private readonly logger = new Logger(PushService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly analytics: AnalyticsService,
    @Inject(APNS_SENDER) private readonly apns: ApnsSender,
  ) {}

  /** A token belongs to one account: signing in elsewhere on the device moves it. */
  async register(userId: string, device: RegisterDevice): Promise<void> {
    const token = device.token.toLowerCase();
    await this.prisma.deviceToken.upsert({
      where: { token },
      create: { userId, token, environment: device.environment, platform: device.platform },
      update: {
        userId,
        environment: device.environment,
        platform: device.platform,
        lastSeenAt: new Date(),
        invalidatedAt: null,
      },
    });
  }

  async unregister(userId: string, token: string): Promise<void> {
    await this.prisma.deviceToken.deleteMany({ where: { userId, token: token.toLowerCase() } });
  }

  /** The push job. Throws when a device should be tried again (the queue retries). */
  async send(job: PushJob): Promise<void> {
    const devices = await this.prisma.deviceToken.findMany({
      where: { userId: job.userId, invalidatedAt: null },
    });
    if (devices.length === 0) {
      this.logger.log(`Push ${job.type} of dream ${job.dreamId}: the user has no devices`);
      return;
    }

    // The preview is a nicety: reading it must never cost the push itself.
    const alert = await this.alertFor(job).catch(() => ALERTS[job.type]);
    const payload = {
      aps: { alert, sound: 'default', 'thread-id': 'dreams' },
      // The app opens this dream when the notification is tapped.
      dreamId: job.dreamId,
      type: job.type,
    };
    let retry = false;
    let sent = 0;
    for (const device of devices) {
      const result = await this.apns.send({
        token: device.token,
        environment: device.environment,
        payload,
        collapseId: `dream-${job.dreamId}`,
      });
      if (result === 'sent') sent++;
      else if (result === 'invalid_token') {
        // Uninstalled or rotated: never used again.
        await this.prisma.deviceToken.delete({ where: { id: device.id } }).catch(() => undefined);
        this.logger.log(`Removed an invalid device token of user ${job.userId}`);
      } else retry = true;
    }
    // Ids and counts only: a push's delivery can be followed in the log, never its token.
    this.logger.log(
      `Push ${job.type} of dream ${job.dreamId}: sent to ${sent} of ${devices.length} device(s)`,
    );
    if (sent > 0) this.analytics.capture(job.userId, 'push_sent', { type: job.type });
    if (retry) throw new Error('APNs asked to try again later');
  }

  /**
   * "Your dream is ready" with the opening of the interpretation in the user's
   * main lens; the generic line when there is none to show. Read at send time,
   * so the text never sits in the queue.
   */
  private async alertFor(job: PushJob): Promise<{ title: string; body: string }> {
    const generic = ALERTS[job.type];
    if (job.type !== 'interpretation_ready') return generic;
    const [interpretation, profile] = await Promise.all([
      this.prisma.interpretation.findUnique({
        where: { dreamId: job.dreamId },
        select: { content: true, safetyFlag: true },
      }),
      this.prisma.profile.findUnique({
        where: { userId: job.userId },
        select: { preferredLens: true },
      }),
    ]);
    if (!interpretation || interpretation.safetyFlag) return generic;
    const stored = LensesSchema.safeParse(interpretation.content);
    if (!stored.success) return generic;
    const text = stored.data.lenses[profile?.preferredLens ?? 'psychology'];
    return text.trim() ? { title: generic.title, body: opening(text) } : generic;
  }

  onApplicationShutdown(): Promise<void> {
    return this.apns.close();
  }
}
