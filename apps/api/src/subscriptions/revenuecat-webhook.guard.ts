import { type CanActivate, type ExecutionContext, Injectable, Logger } from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../common/errors/app-exception';
import { AppConfigService } from '../config/app-config.service';
import { safeEqual } from '../crypto/tokens';

/**
 * RevenueCat sends the Authorization value configured in its dashboard
 * verbatim. Without REVENUECAT_WEBHOOK_AUTH every delivery is refused: an open
 * webhook would let anyone grant themselves premium.
 */
@Injectable()
export class RevenueCatWebhookGuard implements CanActivate {
  private readonly logger = new Logger(RevenueCatWebhookGuard.name);

  constructor(private readonly config: AppConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get('REVENUECAT_WEBHOOK_AUTH');
    const given = context.switchToHttp().getRequest<Request>().headers.authorization ?? '';
    if (!expected) {
      this.logger.warn('RevenueCat webhook refused: REVENUECAT_WEBHOOK_AUTH is not set');
      throw new AppException('AUTH_REQUIRED', 'Webhook authorization is not configured');
    }
    if (!given || !safeEqual(given, expected))
      throw new AppException('AUTH_REQUIRED', 'Invalid webhook authorization');
    return true;
  }
}
