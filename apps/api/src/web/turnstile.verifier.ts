import { Injectable, Logger } from '@nestjs/common';
import { AppException } from '../common/errors/app-exception';
import { AppConfigService } from '../config/app-config.service';

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * Cloudflare Turnstile: the web interpreter spends model money for anonymous
 * visitors, so a bot check comes first. Off (with a warning) until
 * TURNSTILE_SECRET_KEY is set.
 */
@Injectable()
export class TurnstileVerifier {
  private readonly logger = new Logger(TurnstileVerifier.name);
  private warned = false;

  constructor(private readonly config: AppConfigService) {}

  get enabled(): boolean {
    return !!this.config.get('TURNSTILE_SECRET_KEY');
  }

  async verify(token: string | undefined, ip: string): Promise<void> {
    if (!this.enabled) {
      if (!this.warned)
        this.logger.warn('TURNSTILE_SECRET_KEY is not set - no bot check on the web interpreter');
      this.warned = true;
      return;
    }
    if (!token) throw new AppException('BOT_CHECK_FAILED', 'Complete the check and try again');
    const body = new URLSearchParams({
      secret: this.config.get('TURNSTILE_SECRET_KEY'),
      response: token,
      remoteip: ip,
    });
    let ok = false;
    try {
      const res = await fetch(SITEVERIFY, {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(5000),
      });
      ok = res.ok && ((await res.json()) as { success?: boolean }).success === true;
    } catch (error) {
      // Cloudflare down: let the daily limits hold the line rather than lock everyone out.
      this.logger.warn(`Turnstile unreachable: ${(error as Error).message}`);
      return;
    }
    if (!ok) throw new AppException('BOT_CHECK_FAILED', 'Complete the check and try again');
  }
}
