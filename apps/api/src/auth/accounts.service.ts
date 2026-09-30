import { Injectable, Logger } from '@nestjs/common';
import { Prisma, type User } from '@prisma/client';
import {
  PaywallVariantSchema,
  type AppleSignIn,
  type AuthTokens,
  type GoogleSignIn,
} from '@dreamer/shared';
import { AnalyticsService } from '../analytics/analytics.service';
import { EncryptionService } from '../crypto/encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import { PaywallService } from '../subscriptions/paywall.service';
import { AppleAuthClient } from './apple/apple-auth.client';
import { AppleIdentityVerifier } from './apple/apple-identity.verifier';
import { GoogleIdentityVerifier } from './google/google-identity.verifier';
import { TokenService } from './token.service';

type Provider = 'apple' | 'google' | 'email';

/** What an identity provider vouches for, whichever it is. */
interface ProviderIdentity {
  sub: string;
  email: string | null;
  emailVerified: boolean;
}

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/**
 * Finds or creates the account behind a sign-in. The key of an Apple or Google
 * account is the provider's `sub` - the email may be a private relay, absent
 * or changed later. A sign-in whose verified email already belongs to an
 * account (created with an email link or the other provider) is linked to that
 * account instead of creating a second one.
 */
@Injectable()
export class AccountsService {
  private readonly logger = new Logger(AccountsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly apple: AppleIdentityVerifier,
    private readonly google: GoogleIdentityVerifier,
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

    const { user, isNew } = await this.findOrCreate('apple', identity, name);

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

  async signInWithGoogle(input: GoogleSignIn): Promise<AuthTokens> {
    const identity = await this.google.verify(input.idToken, input.nonce);
    const { user, isNew } = await this.findOrCreate('google', identity, identity.name);
    await this.touch(user.id, 'google', identity.sub);
    this.trackSignIn(user, isNew, 'google');
    return this.tokens.issue(user.id, isNew);
  }

  /** user_signed_up carries the paywall variant, which also becomes a person property. */
  trackSignIn(user: User, isNew: boolean, method: Provider): void {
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

  private async findOrCreate(
    provider: 'apple' | 'google',
    identity: ProviderIdentity,
    name: string | null,
  ): Promise<{ user: User; isNew: boolean }> {
    const known = await this.prisma.authIdentity.findUnique({
      where: { provider_subject: { provider, subject: identity.sub } },
      include: { user: { include: { profile: true } } },
    });
    if (known) {
      // Apple sends the name only once; a name is kept only when the profile has none.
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
        await this.linkIdentity(byEmail.id, provider, identity.sub, email);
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
          identities: { create: { provider, subject: identity.sub, email: identity.email } },
        },
      });
      return { user, isNew: true };
    } catch (error) {
      if (isUniqueViolation(error)) {
        this.logger.warn(
          `Concurrent ${provider} sign-in for the same account - using the one created first`,
        );
        return this.findOrCreate(provider, identity, name);
      }
      throw error;
    }
  }

  private async linkIdentity(
    userId: string,
    provider: Provider,
    subject: string,
    email: string | null,
  ) {
    await this.prisma.authIdentity.upsert({
      where: { provider_subject: { provider, subject } },
      update: {},
      create: { userId, provider, subject, email },
    });
  }

  private async touch(userId: string, provider: Provider, subject: string): Promise<void> {
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { lastSeenAt: now } }),
      this.prisma.authIdentity.update({
        where: { provider_subject: { provider, subject } },
        data: { lastUsedAt: now },
      }),
    ]);
  }

  async markSignedIn(userId: string, provider: Provider, subject: string): Promise<void> {
    await this.touch(userId, provider, subject);
  }
}
