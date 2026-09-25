import { PERSON_PROPERTIES, TRACKING_PLAN, type EventName } from '@dreamer/shared';
import { z } from 'zod';

/** docs/tracking-plan.md, rendered from the tracking plan in @dreamer/shared. */
export function renderTrackingPlan(): string {
  const rows = (Object.keys(TRACKING_PLAN) as EventName[]).map((name) => {
    const event = TRACKING_PLAN[name];
    const json = z.toJSONSchema(event.properties, { unrepresentable: 'any' }) as {
      properties?: Record<string, unknown>;
      oneOf?: Array<{ properties?: Record<string, unknown> }>;
      anyOf?: Array<{ properties?: Record<string, unknown> }>;
    };
    const keys = new Set<string>(Object.keys(json.properties ?? {}));
    for (const variant of [...(json.oneOf ?? []), ...(json.anyOf ?? [])]) {
      for (const key of Object.keys(variant.properties ?? {})) keys.add(key);
    }
    const props = keys.size ? [...keys].map((k) => `\`${k}\``).join(', ') : '-';
    return `| \`${name}\` | ${event.owner} | ${event.destinations.join(', ')} | ${props} | ${event.description} |`;
  });
  return [
    '# Tracking plan',
    '',
    'Generated from `packages/shared/src/api/tracking.ts` by `pnpm contract` - do not edit by hand.',
    '',
    'Owners: **client** = the iOS app, **server** = this API (PostHog, `distinct_id` = user id, the same id',
    'the app identifies with), **revenuecat** / **mmp** = sent by the integration, not by our code.',
    '',
    'Rule: no personal content in any event - dream texts, titles, notes, emails, names and tokens are',
    'never properties (`FORBIDDEN_PROPERTY_KEYS`, enforced by `analyticsProperties()`).',
    '',
    '| Event | Owner | Destinations | Properties | Meaning |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
    '## Person properties (server)',
    '',
    '| Property | Values |',
    '| --- | --- |',
    ...Object.entries(PERSON_PROPERTIES.shape).map(
      ([key, schema]) =>
        `| \`${key}\` | ${(schema.options as readonly string[]).map((o) => `\`${o}\``).join(', ')} |`,
    ),
    '',
  ].join('\n');
}
