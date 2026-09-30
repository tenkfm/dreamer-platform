import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';

/** A subscription as RevenueCat's API v2 returns it (the fields we read), store id resolved. */
export interface RevenueCatSubscription {
  status: string;
  auto_renewal_status?: string | null;
  gives_access?: boolean;
  current_period_ends_at?: number | null;
  ends_at?: number | null;
  store?: string | null;
  environment?: string | null;
  product_id?: string | null;
  entitlements?: { items?: Array<{ lookup_key?: string }> };
  /** The product's store identifier ("dreamer.yearly"), looked up from `product_id`. */
  productStoreId: string | null;
}

/** What the premium check needs to know about a customer. */
export interface RevenueCatCustomer {
  subscriptions: RevenueCatSubscription[];
  /** Active entitlements by lookup key - also those without a subscription (grants, lifetime). */
  activeEntitlements: Array<{ lookupKey: string; expiresAt: number | null }>;
}

/**
 * RevenueCat REST API v2, one project (REVENUECAT_PROJECT_ID). The app
 * configures Purchases with appUserID = our user id, so the customer id is
 * the same on both sides. Used as the premium fallback (a purchase the webhook
 * has not reported yet) and for account deletion. The key needs "Customer
 * information: Read & Write" only.
 */
@Injectable()
export class RevenueCatClient {
  private readonly logger = new Logger(RevenueCatClient.name);
  static readonly BASE = 'https://api.revenuecat.com/v2';
  /** Product and entitlement ids hardly ever change: looked up once per process. */
  private readonly productStoreIds = new Map<string, string | null>();
  private entitlementKeys: Map<string, string> | null = null;

  constructor(private readonly config: AppConfigService) {}

  get configured(): boolean {
    return this.config.warnIfMissing(
      'RevenueCat API',
      'REVENUECAT_API_KEY',
      'REVENUECAT_PROJECT_ID',
    );
  }

  private url(path: string): string {
    return `${RevenueCatClient.BASE}/projects/${encodeURIComponent(this.config.get('REVENUECAT_PROJECT_ID'))}${path}`;
  }

  private async get<T>(path: string): Promise<T | null> {
    const res = await fetch(this.url(path), {
      headers: { Authorization: `Bearer ${this.config.get('REVENUECAT_API_KEY')}` },
      signal: AbortSignal.timeout(5000),
    });
    if (res.status === 404) return null;
    if (!res.ok)
      throw new Error(`RevenueCat ${path.split('/')[1]} lookup failed: HTTP ${res.status}`);
    return (await res.json()) as T;
  }

  private async productStoreId(productId: string | null | undefined): Promise<string | null> {
    if (!productId) return null;
    if (!this.productStoreIds.has(productId)) {
      const product = await this.get<{ store_identifier?: string }>(
        `/products/${encodeURIComponent(productId)}`,
      );
      this.productStoreIds.set(productId, product?.store_identifier ?? null);
    }
    return this.productStoreIds.get(productId) ?? null;
  }

  private async entitlementKey(entitlementId: string): Promise<string | null> {
    if (!this.entitlementKeys?.has(entitlementId)) {
      const list = await this.get<{ items?: Array<{ id: string; lookup_key: string }> }>(
        '/entitlements?limit=100',
      );
      this.entitlementKeys = new Map((list?.items ?? []).map((e) => [e.id, e.lookup_key]));
    }
    return this.entitlementKeys.get(entitlementId) ?? null;
  }

  /** The customer, or null when RevenueCat does not know the user (or is not configured). */
  async getCustomer(customerId: string): Promise<RevenueCatCustomer | null> {
    if (!this.configured) return null;
    const id = encodeURIComponent(customerId);
    const customer = await this.get<{
      active_entitlements?: {
        items?: Array<{ entitlement_id: string; expires_at?: number | null }>;
      };
    }>(`/customers/${id}`);
    if (!customer) return null;
    const subs =
      (await this.get<{ items?: Array<Omit<RevenueCatSubscription, 'productStoreId'>> }>(
        `/customers/${id}/subscriptions?limit=20`,
      )) ?? {};
    const subscriptions = await Promise.all(
      (subs.items ?? []).map(async (s) => ({
        ...s,
        productStoreId: await this.productStoreId(s.product_id),
      })),
    );
    const activeEntitlements = [];
    for (const e of customer.active_entitlements?.items ?? []) {
      const lookupKey = await this.entitlementKey(e.entitlement_id);
      if (lookupKey) activeEntitlements.push({ lookupKey, expiresAt: e.expires_at ?? null });
    }
    return { subscriptions, activeEntitlements };
  }

  /** GDPR delete of the customer. 'skipped' when not configured. */
  async deleteCustomer(customerId: string): Promise<'done' | 'skipped'> {
    if (!this.configured) return 'skipped';
    const res = await fetch(this.url(`/customers/${encodeURIComponent(customerId)}`), {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${this.config.get('REVENUECAT_API_KEY')}` },
      signal: AbortSignal.timeout(10_000),
    });
    // 404: never purchased anything - nothing to delete.
    if (!res.ok && res.status !== 404)
      throw new Error(`RevenueCat delete failed: HTTP ${res.status}`);
    this.logger.log('RevenueCat customer deleted');
    return 'done';
  }
}
