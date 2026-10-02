import { Inject, Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import type { RegisterDevice } from '@dreamer/shared';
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

/**
 * What the lock screen shows. Deliberately generic: a dream's title or text
 * never appears outside the app.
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

    const payload = {
      aps: { alert: ALERTS[job.type], sound: 'default', 'thread-id': 'dreams' },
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

  onApplicationShutdown(): Promise<void> {
    return this.apns.close();
  }
}
