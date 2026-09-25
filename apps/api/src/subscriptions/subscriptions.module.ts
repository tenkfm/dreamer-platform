import { Module } from '@nestjs/common';
import { PremiumService } from './premium.service';
import { PremiumGuard } from './requires-premium';
import { RevenueCatWebhookController } from './revenuecat-webhook.controller';
import { RevenueCatWebhookGuard } from './revenuecat-webhook.guard';
import { RevenueCatWebhookService } from './revenuecat-webhook.service';
import { SubscriptionController } from './subscription.controller';

@Module({
  controllers: [RevenueCatWebhookController, SubscriptionController],
  providers: [RevenueCatWebhookService, RevenueCatWebhookGuard, PremiumService, PremiumGuard],
  exports: [RevenueCatWebhookService, PremiumService, PremiumGuard],
})
export class SubscriptionsModule {}
