import { Inject, Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { EMAIL_TRANSPORT, type EmailTransport } from '../email/email.transport';
import { escapeHtml } from '../admin/admin-pages';

export const ALERTER = Symbol('ALERTER');

export interface Alerter {
  send(message: string): Promise<void>;
}

/**
 * Where alerts go: Telegram (ALERTS_TELEGRAM_*), else an email
 * (ALERTS_EMAIL), and always an error line in the logs. Alerts carry numbers
 * only - never a user's id, email or dream.
 */
@Injectable()
export class ChannelAlerter implements Alerter {
  private readonly logger = new Logger('Alert');

  constructor(
    private readonly config: AppConfigService,
    @Inject(EMAIL_TRANSPORT) private readonly email: EmailTransport,
  ) {}

  /** Which stage speaks - staging and production may share a chat. */
  private get source(): string {
    try {
      return `Dreamer ${new URL(this.config.get('APP_URL')).host}`;
    } catch {
      return 'Dreamer API';
    }
  }

  async send(message: string): Promise<void> {
    this.logger.error(message);
    const token = this.config.get('ALERTS_TELEGRAM_BOT_TOKEN');
    const chat = this.config.get('ALERTS_TELEGRAM_CHAT_ID');
    try {
      if (token && chat) {
        const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: chat, text: `${this.source}: ${message}` }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) throw new Error(`Telegram HTTP ${res.status}`);
        return;
      }
      const to = this.config.get('ALERTS_EMAIL');
      if (to)
        await this.email.send({
          to,
          subject: `${this.source} alert`,
          text: message,
          html: `<p>${escapeHtml(message)}</p>`,
          tag: 'alert',
        });
    } catch (error) {
      this.logger.error(`Alert not delivered: ${(error as Error).message}`);
    }
  }
}
