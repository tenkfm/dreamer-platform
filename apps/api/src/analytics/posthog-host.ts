/**
 * PostHog has two hosts: events go to the ingestion host (eu.i.posthog.com,
 * POSTHOG_HOST), its private API - persons, dashboards - is on the app host
 * (eu.posthog.com). A self-hosted PostHog has one host for both.
 */
export function posthogAppHost(ingestionHost: string): string {
  return ingestionHost.replace(/\/$/, '').replace('.i.posthog.com', '.posthog.com');
}
