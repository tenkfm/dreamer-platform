import { Inject, Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import type { RegisterDevice } from '@dreamer/shared';
import { AnalyticsService } from '../analytics/analytics.service';
import { PrismaService } from '../prisma/prisma.service';
import { APNS_SENDER, type ApnsSender } from './apns.client';

export type PushType = 'interpretation_ready' | 'image_ready';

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
  image_ready: { title: 'Your dream has a picture', body: 'Tap to see it.' },
};

/**
 * Event pushes (the morning reminder is a local notification in the app):
 * the interpretation and the image are ready while the app is in the
 * background. Both use the dream as collapse id, so the image replaces the
 * first notification instead of adding a second one; in the foreground the
 * app does not show them.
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
    if (devices.length === 0) return;

    const payload = {
      aps: { alert: ALERTS[job.type], sound: 'default', 'thread-id': 'dreams' },
      // The app opens this dream when the notification is tapped.
      dreamId: job.dreamId,
      type: job.type,
    };
    let retry = false;
    let sent = false;
    for (const device of devices) {
      const result = await this.apns.send({
        token: device.token,
        environment: device.environment,
        payload,
        collapseId: `dream-${job.dreamId}`,
      });
      if (result === 'sent') sent = true;
      else if (result === 'invalid_token') {
        // Uninstalled or rotated: never used again.
        await this.prisma.deviceToken.delete({ where: { id: device.id } }).catch(() => undefined);
        this.logger.log(`Removed an invalid device token of user ${job.userId}`);
      } else retry = true;
    }
    if (sent) this.analytics.capture(job.userId, 'push_sent', { type: job.type });
    if (retry) throw new Error('APNs asked to try again later');
  }

  onApplicationShutdown(): Promise<void> {
    return this.apns.close();
  }
}
