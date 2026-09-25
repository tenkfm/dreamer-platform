import { Controller, Get } from '@nestjs/common';
import type { Subscription } from '@dreamer/shared';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { PremiumService } from './premium.service';

@Controller('subscription')
export class SubscriptionController {
  constructor(private readonly premium: PremiumService) {}

  /** The app calls it after a purchase and on launch; RevenueCat is asked when the table says no. */
  @Get()
  get(@CurrentUser() user: AuthUser): Promise<Subscription> {
    return this.premium.subscription(user.id);
  }
}
