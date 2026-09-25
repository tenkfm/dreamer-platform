import { Inject, Injectable, Logger } from '@nestjs/common';
import type { AuthTokens } from '@dreamer/shared';
import { AnalyticsService } from '../analytics/analytics.service';
import { AppException } from '../common/errors/app-exception';
import { RateLimitService } from '../common/rate-limit/rate-limit.service';
import { AppConfigService } from '../config/app-config.service';
import { randomToken, sha256 } from '../crypto/tokens';
import { EMAIL_TRANSPORT, type EmailTransport } from '../email/email.transport';
import { magicLinkEmail } from '../email/templates';
import { PrismaService } from '../prisma/prisma.service';
import { AccountsService } from './accounts.service';
import { TokenService } from './token.service';

export const MAGIC_LINK_TTL_MINUTES = 15;
/** Emails per hour, per address and per IP (BE-02.2). */
export const MAGIC_LINK_HOURLY_LIMIT = 5;
/** Path of the universal link; apple-app-site-association routes it to the app. */
export const MAGIC_LINK_PATH = '/auth/verify';

/**
 * Sign-in by email: a single-use link, valid 15 minutes, stored only as a
 * hash. The same flow signs up an unknown address - the account exists once
 * the link is opened, never before (so requesting a link reveals nothing).
 */
@Injectable()
export class MagicLinkService {
  private readonly logger = new Logger(MagicLinkService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly limits: RateLimitService,
    private readonly config: AppConfigService,
    private readonly accounts: AccountsService,
    private readonly tokens: TokenService,
    private readonly analytics: AnalyticsService,
    @Inject(EMAIL_TRANSPORT) private readonly email: EmailTransport,
  ) {}

  async request(email: string, ip: string): Promise<void> {
    await this.limits.consume(`magic:email:${sha256(email)}`, MAGIC_LINK_HOURLY_LIMIT, 3600);
    await this.limits.consume(`magic:ip:${ip}`, MAGIC_LINK_HOURLY_LIMIT, 3600);

    const token = randomToken(32);
    await this.prisma.magicLinkToken.create({
      data: {
        email,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + MAGIC_LINK_TTL_MINUTES * 60_000),
      },
    });

    const link = new URL(MAGIC_LINK_PATH, this.config.get('APP_LINK_BASE_URL'));
    link.searchParams.set('token', token);
    const message = magicLinkEmail(link.toString(), MAGIC_LINK_TTL_MINUTES);
    try {
      await this.email.send({ to: email, ...message, tag: 'magic_link' });
    } catch (error) {
      this.logger.error(`Magic link email failed: ${(error as Error).message}`);
      throw new AppException(
        'PROVIDER_UNAVAILABLE',
        'We could not send the email, try again in a moment',
      );
    }
  }

  /**
   * Spends the link. The claim is one conditional update (unused, unexpired),
   * so the same link opened twice - or on two devices at once - signs in once.
   */
  async verify(token: string): Promise<AuthTokens> {
    const tokenHash = sha256(token);
    const claimed = await this.prisma.magicLinkToken.updateMany({
      where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (claimed.count === 0) {
      throw new AppException(
        'AUTH_LINK_EXPIRED',
        'This link has expired or was already used - ask for a new one',
      );
    }
    const { email } = await this.prisma.magicLinkToken.findUniqueOrThrow({ where: { tokenHash } });
    const { user, isNew } = await this.accounts.findOrCreateByEmail(email);
    if (!user.emailVerifiedAt)
      await this.prisma.user.update({
        where: { id: user.id },
        data: { emailVerifiedAt: new Date() },
      });
    await this.accounts.markSignedIn(user.id, 'email', email);
    this.analytics.capture(user.id, isNew ? 'user_signed_up' : 'user_signed_in', {
      method: 'email',
    });
    return this.tokens.issue(user.id, isNew);
  }
}
