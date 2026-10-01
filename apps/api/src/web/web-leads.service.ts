import { Inject, Injectable, Logger } from '@nestjs/common';
import type { WebLeadRequest } from '@dreamer/shared';
import { AppException } from '../common/errors/app-exception';
import { AppConfigService } from '../config/app-config.service';
import { sha256 } from '../crypto/tokens';
import { EMAIL_TRANSPORT, type EmailTransport } from '../email/email.transport';
import { androidWaitlistEmail, sendToPhoneEmail } from '../email/templates';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { deviceHashOf } from './web-interpreter.service';

/** Emails one visitor may leave per hour - a form, not a mail cannon. */
export const WEB_LEADS_PER_HOUR = 5;
/** The same address gets the same email again only after this pause. */
const RESEND_AFTER_MS = 10 * 60_000;

/**
 * Emails left on the site: "Send to my phone" (the App Store link by email,
 * for desktop visitors) and the Android waitlist. The address is stored for
 * that purpose; marketing only with `marketingConsent`. Never logged.
 */
@Injectable()
export class WebLeadsService {
  private readonly logger = new Logger(WebLeadsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly config: AppConfigService,
    @Inject(EMAIL_TRANSPORT) private readonly email: EmailTransport,
  ) {}

  async leave(req: WebLeadRequest, ip: string, now = new Date()): Promise<void> {
    const bucket = `web:leads:${sha256(`web-ip:${ip}`).slice(0, 32)}:${Math.floor(now.getTime() / 3_600_000)}`;
    const count = await this.redis.client.incr(bucket);
    if (count === 1) await this.redis.client.expire(bucket, 7200);
    if (count > WEB_LEADS_PER_HOUR)
      throw new AppException('RATE_LIMITED', 'Too many emails from here - try again later', {
        retryAfterSec: 3600,
      });

    const email = req.email.trim().toLowerCase();
    const existing = await this.prisma.webLead.findUnique({
      where: { email_source: { email, source: req.source } },
    });
    const lead = existing
      ? await this.prisma.webLead.update({
          where: { id: existing.id },
          // Consent once given stays given until the person unsubscribes.
          data: { marketingConsent: existing.marketingConsent || req.marketingConsent },
        })
      : await this.prisma.webLead.create({
          data: {
            email,
            source: req.source,
            marketingConsent: req.marketingConsent,
            deviceHash: deviceHashOf(req.deviceId),
          },
        });
    if (lead.emailSentAt && now.getTime() - lead.emailSentAt.getTime() < RESEND_AFTER_MS) return;

    const link = `${this.config.get('APP_STORE_URL')}?ct=web_email`;
    const content =
      req.source === 'send_to_phone' ? sendToPhoneEmail(link) : androidWaitlistEmail();
    await this.email.send({ to: email, ...content, tag: `web_${req.source}` });
    await this.prisma.webLead.update({ where: { id: lead.id }, data: { emailSentAt: now } });
    this.logger.log(`Web lead ${lead.id} (${req.source}) emailed`);
  }
}
