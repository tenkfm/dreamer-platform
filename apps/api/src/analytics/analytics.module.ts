import { Global, Module, OnModuleInit } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { AnalyticsService } from './analytics.service';
import { PostHogSink } from './posthog.sink';

@Global()
@Module({ providers: [AnalyticsService], exports: [AnalyticsService] })
export class AnalyticsModule implements OnModuleInit {
  constructor(
    private readonly analytics: AnalyticsService,
    private readonly config: AppConfigService,
  ) {}

  /** PostHog when POSTHOG_KEY is set; otherwise events only reach the debug log. */
  onModuleInit(): void {
    if (this.config.warnIfMissing('Analytics (PostHog)', 'POSTHOG_KEY'))
      this.analytics.use(
        new PostHogSink(this.config.get('POSTHOG_KEY'), this.config.get('POSTHOG_HOST')),
      );
  }
}
