import { Controller, Get } from '@nestjs/common';
import type { Subscription } from '@dreamer/shared';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { PaywallService } from './paywall.service';
import { PremiumService } from './premium.service';

@Controller('subscription')
export class SubscriptionController {
  constructor(
    private readonly premium: PremiumService,
    private readonly paywall: PaywallService,
  ) {}

  /** The app calls it after a purchase and on launch; RevenueCat is asked when the table says no. */
  @Get()
  async get(@CurrentUser() user: AuthUser): Promise<Subscription> {
    const paywallVariant = await this.paywall.variant(user.id);
    const freeInterpretationsLeft = await this.paywall.freeLeft(user.id, paywallVariant);
    return this.premium.subscription(user.id, { freeInterpretationsLeft, paywallVariant });
  }
}
