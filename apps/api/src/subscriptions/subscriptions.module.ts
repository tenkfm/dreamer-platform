import { Module } from '@nestjs/common';
import { RevenueCatWebhookController } from './revenuecat-webhook.controller';
import { RevenueCatWebhookGuard } from './revenuecat-webhook.guard';
import { RevenueCatWebhookService } from './revenuecat-webhook.service';

@Module({
  controllers: [RevenueCatWebhookController],
  providers: [RevenueCatWebhookService, RevenueCatWebhookGuard],
  exports: [RevenueCatWebhookService],
})
export class SubscriptionsModule {}
