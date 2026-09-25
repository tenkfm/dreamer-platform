import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';

/**
 * RevenueCat REST API (v1). The app configures Purchases with
 * appUserID = our user id, so the id is the same on both sides.
 * Used for account deletion here and as the premium fallback in BE-06.2.
 */
@Injectable()
export class RevenueCatClient {
  private readonly logger = new Logger(RevenueCatClient.name);
  static readonly BASE = 'https://api.revenuecat.com/v1';

  constructor(private readonly config: AppConfigService) {}

  get configured(): boolean {
    return this.config.warnIfMissing('RevenueCat API', 'REVENUECAT_SECRET_API_KEY');
  }

  private headers() {
    return {
      Authorization: `Bearer ${this.config.get('REVENUECAT_SECRET_API_KEY')}`,
      'Content-Type': 'application/json',
    };
  }

  /** The subscriber record, or null when RevenueCat does not know the user (or is not configured). */
  async getSubscriber(appUserId: string): Promise<Record<string, unknown> | null> {
    if (!this.configured) return null;
    const res = await fetch(
      `${RevenueCatClient.BASE}/subscribers/${encodeURIComponent(appUserId)}`,
      {
        headers: this.headers(),
        signal: AbortSignal.timeout(5000),
      },
    );
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`RevenueCat subscriber lookup failed: HTTP ${res.status}`);
    return ((await res.json()) as { subscriber?: Record<string, unknown> }).subscriber ?? null;
  }

  /** GDPR delete of the subscriber. 'skipped' when not configured. */
  async deleteSubscriber(appUserId: string): Promise<'done' | 'skipped'> {
    if (!this.configured) return 'skipped';
    const res = await fetch(
      `${RevenueCatClient.BASE}/subscribers/${encodeURIComponent(appUserId)}`,
      {
        method: 'DELETE',
        headers: this.headers(),
        signal: AbortSignal.timeout(10_000),
      },
    );
    // 404: never purchased anything - nothing to delete.
    if (!res.ok && res.status !== 404)
      throw new Error(`RevenueCat delete failed: HTTP ${res.status}`);
    this.logger.log('RevenueCat subscriber deleted');
    return 'done';
  }
}
