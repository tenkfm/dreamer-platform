import { Global, Module } from '@nestjs/common';
import { PostHogAdminClient } from './posthog-admin.client';
import { RevenueCatClient } from './revenuecat.client';

@Global()
@Module({
  providers: [RevenueCatClient, PostHogAdminClient],
  exports: [RevenueCatClient, PostHogAdminClient],
})
export class IntegrationsModule {}
