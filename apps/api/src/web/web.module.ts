import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { AnalyticsModule } from '../analytics/analytics.module';
import { EmailModule } from '../email/email.module';
import { ShareModule } from '../share/share.module';
import { TurnstileVerifier } from './turnstile.verifier';
import { WebController } from './web.controller';
import { WebInterpreterService } from './web-interpreter.service';
import { WebLeadsService } from './web-leads.service';
import { WebProxyGuard } from './web-proxy.guard';

/** The free dream interpreter of dreamerapp.io (docs/web-interpreter.md). */
@Module({
  imports: [AiModule, AnalyticsModule, EmailModule, ShareModule],
  controllers: [WebController],
  providers: [WebInterpreterService, WebLeadsService, TurnstileVerifier, WebProxyGuard],
})
export class WebModule {}
