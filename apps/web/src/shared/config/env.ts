/**
 * Frontend configuration. Only VITE_* values exist here and they are public by
 * definition - provider keys (Stripe, R2, OpenAI, kie.ai, Resend) stay server-side.
 */

export type DataSource = 'http' | 'mock';
export type PaywallMode = 'hard' | 'soft';

const rawSource = import.meta.env.VITE_DATA_SOURCE;
const dataSource: DataSource = rawSource === 'http' ? 'http' : 'mock';
const rawPaywall = import.meta.env.VITE_PAYWALL_MODE;

export const env = {
  apiBaseUrl: (import.meta.env.VITE_API_URL ?? 'http://localhost:3100').replace(/\/$/, ''),

  /**
   * Which gateway implementation backs the app. `mock` runs entirely in the
   * browser on seeded data (phase 1); `http` talks to the NestJS API. Every
   * screen depends on the gateway interfaces, never on a transport.
   */
  dataSource,

  /**
   * `hard`: the paywall has no way past it without a subscription (production).
   * `soft`: its close button leads to Today - how phase 1 is tested on mocks.
   */
  paywallMode: (rawPaywall === 'hard' || rawPaywall === 'soft'
    ? rawPaywall
    : dataSource === 'mock'
      ? 'soft'
      : 'hard') as PaywallMode,

  supportEmail: import.meta.env.VITE_SUPPORT_EMAIL ?? 'support@dreamer.app',

  /** PostHog project key. Absent means analytics never start (local development). */
  posthogKey: import.meta.env.VITE_POSTHOG_KEY ?? '',

  isDev: import.meta.env.DEV,
} as const;
