import { Injectable, Logger } from '@nestjs/common';
import { Prisma, type User } from '@prisma/client';
import { PaywallVariantSchema, type AppleSignIn, type AuthTokens } from '@dreamer/shared';
import { AnalyticsService } from '../analytics/analytics.service';
import { EncryptionService } from '../crypto/encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import { PaywallService } from '../subscriptions/paywall.service';
import { AppleAuthClient } from './apple/apple-auth.client';
import { AppleIdentityVerifier, type AppleIdentity } from './apple/apple-identity.verifier';
import { TokenService } from './token.service';

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/**
 * Finds or creates the account behind a sign-in. The key of an Apple account
 * is Apple's `sub` - the email may be a private relay or absent. An Apple
 * sign-in whose verified email already belongs to an account (created with an
 * email link) is linked to that account instead of creating a second one.
 */
@Injectable()
export class AccountsService {
  private readonly logger = new Logger(AccountsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly apple: AppleIdentityVerifier,
    private readonly appleClient: AppleAuthClient,
    private readonly tokens: TokenService,
    private readonly encryption: EncryptionService,
    private readonly analytics: AnalyticsService,
    private readonly paywall: PaywallService,
  ) {}

  async signInWithApple(input: AppleSignIn): Promise<AuthTokens> {
    const identity = await this.apple.verify(input.identityToken, input.nonce);
    const name =
      [input.fullName?.givenName, input.fullName?.familyName].filter(Boolean).join(' ').trim() ||
      null;

    const { user, isNew } = await this.findOrCreateApple(identity, name);

    if (input.authorizationCode) {
      const appleRefresh = await this.appleClient.exchangeCode(input.authorizationCode);
      if (appleRefresh) {
        await this.prisma.authIdentity.update({
          where: { provider_subject: { provider: 'apple', subject: identity.sub } },
          data: { appleRefreshTokenEnc: this.encryption.encrypt(appleRefresh) },
        });
      }
    }
    await this.touch(user.id, 'apple', identity.sub);
    this.trackSignIn(user, isNew, 'apple');
    return this.tokens.issue(user.id, isNew);
  }

  /** user_signed_up carries the paywall variant, which also becomes a person property. */
  trackSignIn(user: User, isNew: boolean, method: 'apple' | 'email'): void {
    if (!isNew) {
      this.analytics.capture(user.id, 'user_signed_in', { method });
      return;
    }
    const paywallVariant = PaywallVariantSchema.catch('hard').parse(user.abVariant);
    this.analytics.identify(user.id, { paywall_variant: paywallVariant });
    this.analytics.capture(user.id, 'user_signed_up', { method, paywallVariant });
  }

  /** The account for a verified email (email links); created on first use. */
  async findOrCreateByEmail(email: string): Promise<{ user: User; isNew: boolean }> {
    const identity = await this.prisma.authIdentity.findUnique({
      where: { provider_subject: { provider: 'email', subject: email } },
      include: { user: true },
    });
    if (identity) return { user: identity.user, isNew: false };

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      await this.linkIdentity(existing.id, 'email', email, email);
      return { user: existing, isNew: false };
    }
    try {
      const user = await this.prisma.user.create({
        data: {
          email,
          emailVerifiedAt: new Date(),
          abVariant: this.paywall.newUserVariant(),
          profile: { create: {} },
          identities: { create: { provider: 'email', subject: email, email } },
        },
      });
      return { user, isNew: true };
    } catch (error) {
      // Two links opened at once: the other request created it.
      if (isUniqueViolation(error)) return this.findOrCreateByEmail(email);
      throw error;
    }
  }

  private async findOrCreateApple(
    identity: AppleIdentity,
    name: string | null,
  ): Promise<{ user: User; isNew: boolean }> {
    const known = await this.prisma.authIdentity.findUnique({
      where: { provider_subject: { provider: 'apple', subject: identity.sub } },
      include: { user: { include: { profile: true } } },
    });
    if (known) {
      // Apple sends the name only once; keep it if the profile has none.
      if (name && !known.user.profile?.name) {
        await this.prisma.profile.upsert({
          where: { userId: known.userId },
          update: { name },
          create: { userId: known.userId, name },
        });
      }
      return { user: known.user, isNew: false };
    }

    const email = identity.email && identity.emailVerified ? identity.email : null;
    if (email) {
      const byEmail = await this.prisma.user.findUnique({ where: { email } });
      if (byEmail) {
        await this.linkIdentity(byEmail.id, 'apple', identity.sub, email);
        return { user: byEmail, isNew: false };
      }
    }

    try {
      const user = await this.prisma.user.create({
        data: {
          email,
          emailVerifiedAt: email ? new Date() : null,
          abVariant: this.paywall.newUserVariant(),
          profile: { create: { name } },
          identities: {
            create: { provider: 'apple', subject: identity.sub, email: identity.email },
          },
        },
      });
      return { user, isNew: true };
    } catch (error) {
      if (isUniqueViolation(error)) {
        this.logger.warn(
          'Concurrent Apple sign-in for the same account - using the one created first',
        );
        return this.findOrCreateApple(identity, name);
      }
      throw error;
    }
  }

  private async linkIdentity(
    userId: string,
    provider: 'apple' | 'email',
    subject: string,
    email: string | null,
  ) {
    await this.prisma.authIdentity.upsert({
      where: { provider_subject: { provider, subject } },
      update: {},
      create: { userId, provider, subject, email },
    });
  }

  private async touch(userId: string, provider: 'apple' | 'email', subject: string): Promise<void> {
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { lastSeenAt: now } }),
      this.prisma.authIdentity.update({
        where: { provider_subject: { provider, subject } },
        data: { lastUsedAt: now },
      }),
    ]);
  }

  async markSignedIn(userId: string, provider: 'apple' | 'email', subject: string): Promise<void> {
    await this.touch(userId, provider, subject);
  }
}
