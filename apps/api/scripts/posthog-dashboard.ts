import { GATE1_DASHBOARD } from '../src/analytics/gate1-dashboard';
import { posthogAppHost } from '../src/analytics/posthog-host';

/**
 * BE-09.4: the Gate 1 dashboard in PostHog.
 *
 *   pnpm --filter @dreamer/api posthog:dashboard            shows what would be created
 *   pnpm --filter @dreamer/api posthog:dashboard --apply    creates it (Tony's go-ahead)
 *
 * --apply needs POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID. Running it
 * again adds the insights missing from the dashboard and leaves the rest.
 */
async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  if (!apply) {
    console.log(JSON.stringify(GATE1_DASHBOARD, null, 2));
    console.log(
      `\n${GATE1_DASHBOARD.insights.length} insights. Nothing was sent - add --apply to create them.`,
    );
    return;
  }
  const key = process.env.POSTHOG_PERSONAL_API_KEY;
  const project = process.env.POSTHOG_PROJECT_ID;
  if (!key || !project)
    throw new Error('--apply needs POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID');
  // The private API lives on the app host (eu.posthog.com), not the ingestion one.
  const host = posthogAppHost(process.env.POSTHOG_HOST ?? 'https://eu.i.posthog.com');
  const api = async (path: string, init: RequestInit = {}) => {
    const res = await fetch(`${host}/api/projects/${project}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    });
    if (!res.ok) throw new Error(`PostHog ${path}: HTTP ${res.status} ${await res.text()}`);
    return res.json() as Promise<Record<string, unknown>>;
  };

  const dashboards = (await api(
    `/dashboards/?search=${encodeURIComponent(GATE1_DASHBOARD.name)}`,
  )) as {
    results: Array<{ id: number; name: string }>;
  };
  const dashboard =
    dashboards.results.find((d) => d.name === GATE1_DASHBOARD.name) ??
    ((await api('/dashboards/', {
      method: 'POST',
      body: JSON.stringify({
        name: GATE1_DASHBOARD.name,
        description: GATE1_DASHBOARD.description,
      }),
    })) as { id: number });
  // The dashboard's own tiles, not /insights/?dashboards= - that filter answered 500 (Oct 2026).
  const detail = (await api(`/dashboards/${dashboard.id}/`)) as {
    tiles?: Array<{ insight?: { name?: string } | null }>;
  };
  const have = new Set((detail.tiles ?? []).map((t) => t.insight?.name).filter(Boolean));
  for (const insight of GATE1_DASHBOARD.insights) {
    if (have.has(insight.name)) continue;
    await api('/insights/', {
      method: 'POST',
      body: JSON.stringify({
        name: insight.name,
        description: insight.description,
        query: insight.query,
        dashboards: [dashboard.id],
      }),
    });
    console.log(`+ ${insight.name}`);
  }
  console.log(`Dashboard: ${host}/project/${project}/dashboard/${dashboard.id}`);
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
