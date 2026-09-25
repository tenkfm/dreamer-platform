import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import { Resend } from 'resend';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** A tag for delivery analytics in Resend ("magic_link"). */
  tag: string;
}

export interface EmailTransport {
  send(message: EmailMessage): Promise<void>;
}

export const EMAIL_TRANSPORT = Symbol('EMAIL_TRANSPORT');

export class ResendTransport implements EmailTransport {
  private readonly client: Resend;

  constructor(
    apiKey: string,
    private readonly from: string,
  ) {
    this.client = new Resend(apiKey);
  }

  async send(message: EmailMessage): Promise<void> {
    const { error } = await this.client.emails.send({
      from: this.from,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
      tags: [{ name: 'type', value: message.tag }],
    });
    if (error) throw new Error(`Resend refused the email: ${error.name}`);
  }
}

/**
 * Local development without a Resend key: each email is written to
 * apps/api/.outbox/ (git-ignored) - open the .html to click the link. Never
 * logged: the link is a credential.
 */
export class OutboxTransport implements EmailTransport {
  private readonly logger = new Logger('Outbox');

  constructor(private readonly dir = join(process.cwd(), '.outbox')) {}

  async send(message: EmailMessage): Promise<void> {
    mkdirSync(this.dir, { recursive: true });
    const file = join(
      this.dir,
      `${new Date().toISOString().replace(/[:.]/g, '-')}-${message.tag}.html`,
    );
    writeFileSync(file, message.html);
    this.logger.log(`Email "${message.subject}" written to ${file}`);
  }
}

/** Tests: keeps what was sent. */
export class MemoryTransport implements EmailTransport {
  readonly sent: EmailMessage[] = [];

  async send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
  }
}
