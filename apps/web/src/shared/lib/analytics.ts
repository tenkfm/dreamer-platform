import type { Goal, Lens, PlanId } from '@dreamer/shared/web';
import { env } from '@/shared/config/env';

/**
 * Funnel and product events (docs/04, Analytics). The map is the contract:
 * an event name or property that is not here does not compile.
 */
export interface AnalyticsEvents {
  onboarding_step_viewed: { step: 'welcome' | 'record' | 'understand' | 'goal' | 'lens' };
  quiz_answered: { question: 'goal'; answer: Goal } | { question: 'lens'; answer: Lens };
  account_created: { method: 'email' | 'google' };
  paywall_viewed: Record<string, never>;
  plan_selected: { plan: PlanId };
  checkout_started: { plan: PlanId };
  subscription_started: { plan: PlanId; trial: boolean };
  record_started: Record<string, never>;
  record_finished: { seconds: number };
  details_submitted: { skipped: boolean };
  interpretation_viewed: { lens: Lens };
  lens_promoted: { from: Lens; to: Lens };
  read_aloud_played: { lens: Lens };
  dream_shared: { outcome: 'shared' | 'downloaded' };
  journal_opened: Record<string, never>;
  library_symbol_opened: { symbolId: string };
}

export type AnalyticsEvent = keyof AnalyticsEvents;
export type AnalyticsSink = <E extends AnalyticsEvent>(event: E, props: AnalyticsEvents[E]) => void;

/*
  PostHog is wired in phase 2 behind the EU consent banner (Creogen's
  ConsentProvider pattern). Until then events go to the console in
  development and nowhere in production.
*/
let sink: AnalyticsSink = (event, props) => {
  if (env.isDev && !import.meta.env.VITEST) console.debug('[analytics]', event, props);
};

export function setAnalyticsSink(next: AnalyticsSink): void {
  sink = next;
}

export function track<E extends AnalyticsEvent>(
  event: E,
  ...[props]: AnalyticsEvents[E] extends Record<string, never> ? [] : [AnalyticsEvents[E]]
): void {
  sink(event, (props ?? {}) as AnalyticsEvents[E]);
}
