import { Injectable } from '@nestjs/common';
import { FREE_INTERPRETATIONS, PaywallVariantSchema, type PaywallVariant } from '@dreamer/shared';
import { AnalyticsService } from '../analytics/analytics.service';
import { AppException } from '../common/errors/app-exception';
import { AppConfigService } from '../config/app-config.service';
import { PrismaService } from '../prisma/prisma.service';
import { PremiumService } from './premium.service';

/** The variant of a new user: `oneFree` for PAYWALL_ONE_FREE_PERCENT % of them. */
export function assignPaywallVariant(
  oneFreePercent: number,
  random = Math.random(),
): PaywallVariant {
  return random * 100 < oneFreePercent ? 'oneFree' : 'hard';
}

export interface InterpretationAccess {
  /** Paid by the free tier - to be given back if the dream is not created after all. */
  free: boolean;
  paywallVariant: PaywallVariant;
}

/**
 * The paywall experiment and the free tier. The variant is assigned at
 * sign-up and never changes (a user who saw one paywall must not see the
 * other); accounts older than the experiment get theirs on first use.
 */
@Injectable()
export class PaywallService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly premium: PremiumService,
    private readonly analytics: AnalyticsService,
  ) {}

  /** For the create of a new user. */
  newUserVariant(): PaywallVariant {
    return assignPaywallVariant(this.config.get('PAYWALL_ONE_FREE_PERCENT'));
  }

  async variant(userId: string): Promise<PaywallVariant> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { abVariant: true },
    });
    const known = PaywallVariantSchema.safeParse(user.abVariant);
    if (known.success) return known.data;
    const assigned = this.newUserVariant();
    // Only if still unset: two first requests at once must agree on one variant.
    await this.prisma.user.updateMany({
      where: { id: userId, abVariant: null },
      data: { abVariant: assigned },
    });
    const stored = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { abVariant: true },
    });
    const variant = PaywallVariantSchema.catch('hard').parse(stored.abVariant);
    this.analytics.identify(userId, { paywall_variant: variant });
    return variant;
  }

  async freeLeft(userId: string, variant?: PaywallVariant): Promise<number> {
    const v = variant ?? (await this.variant(userId));
    const { freeInterpretationsUsed } = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { freeInterpretationsUsed: true },
    });
    return Math.max(0, FREE_INTERPRETATIONS[v] - freeInterpretationsUsed);
  }

  /**
   * May this user start a new interpretation? Premium - yes. Otherwise one of
   * the free interpretations of the variant is taken (atomically: two dreams
   * sent at once cannot both take the last one), or 402 PREMIUM_REQUIRED.
   */
  async authorizeInterpretation(userId: string): Promise<InterpretationAccess> {
    const paywallVariant = await this.variant(userId);
    if (await this.premium.isPremium(userId)) return { free: false, paywallVariant };

    const allowed = FREE_INTERPRETATIONS[paywallVariant];
    const taken = await this.prisma.user.updateMany({
      where: { id: userId, freeInterpretationsUsed: { lt: allowed } },
      data: { freeInterpretationsUsed: { increment: 1 } },
    });
    if (taken.count === 1) return { free: true, paywallVariant };

    if (allowed > 0)
      this.analytics.capture(userId, 'limit_reached', {
        limit: 'free_interpretation',
        paywallVariant,
      });
    throw new AppException('PREMIUM_REQUIRED', 'A subscription is required', {
      paywallVariant,
      freeInterpretationsLeft: 0,
    });
  }

  /** Gives the free interpretation back when the dream was not created after all. */
  async refund(userId: string, access: InterpretationAccess): Promise<void> {
    if (!access.free) return;
    await this.prisma.user.updateMany({
      where: { id: userId, freeInterpretationsUsed: { gt: 0 } },
      data: { freeInterpretationsUsed: { decrement: 1 } },
    });
  }
}
