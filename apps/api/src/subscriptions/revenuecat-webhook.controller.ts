import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  RevenueCatWebhookSchema,
  type RevenueCatWebhook,
  type RevenueCatWebhookResult,
} from '@dreamer/shared';
import { Public } from '../common/decorators/public.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { RevenueCatWebhookGuard } from './revenuecat-webhook.guard';
import { RevenueCatWebhookService } from './revenuecat-webhook.service';

/** Server to server: no user session, no per-IP throttle (RevenueCat retries in bursts). */
@Controller('webhooks/revenuecat')
@Public()
@SkipThrottle()
@UseGuards(RevenueCatWebhookGuard)
export class RevenueCatWebhookController {
  constructor(private readonly webhooks: RevenueCatWebhookService) {}

  /** Always 200 once authorized and well-formed - a non-2xx makes RevenueCat retry for days. */
  @Post()
  @HttpCode(200)
  receive(
    @Body(new ZodValidationPipe(RevenueCatWebhookSchema)) body: RevenueCatWebhook,
  ): Promise<RevenueCatWebhookResult> {
    return this.webhooks.handle(body.event);
  }
}
