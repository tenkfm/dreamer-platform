import type { EventName } from '@dreamer/shared';

/*
  The Gate 1 dashboard in PostHog (BE-09.4), as code: `pnpm posthog:dashboard`
  shows it, `--apply` creates it in the project. Events are typed by the
  tracking plan, so renaming an event breaks the build, not the dashboard.
  Attribution (utm_campaign, utm_content) comes from the MMP as person
  properties; revenue from RevenueCat's PostHog integration; spend from
  `ad_spend_recorded` (ad-spend:import --to-posthog).
*/

interface Series {
  event: EventName;
  math?: 'total' | 'dau' | 'sum' | 'p75';
  property?: string;
}

export interface InsightSpec {
  name: string;
  description: string;
  /** Events and the properties the insight reads (checked against the plan in tests). */
  uses: Series[];
  query: Record<string, unknown>;
}

const DATE_RANGE = { date_from: '-30d' };

const node = (s: Series) => ({
  kind: 'EventsNode',
  event: s.event,
  name: s.event,
  ...(s.math && s.math !== 'total' ? { math: s.math } : {}),
  ...(s.property ? { math_property: s.property } : {}),
});

function funnel(
  name: string,
  description: string,
  steps: EventName[],
  breakdown?: string,
  days = 14,
): InsightSpec {
  return {
    name,
    description,
    uses: steps.map((event) => ({ event })),
    query: {
      kind: 'InsightVizNode',
      source: {
        kind: 'FunnelsQuery',
        series: steps.map((event) => node({ event })),
        funnelsFilter: { funnelWindowInterval: days, funnelWindowIntervalUnit: 'day' },
        dateRange: DATE_RANGE,
        ...(breakdown ? { breakdownFilter: { breakdown, breakdown_type: 'person' } } : {}),
      },
    },
  };
}

function trends(
  name: string,
  description: string,
  series: Series[],
  options: { formula?: string; display?: string } = {},
): InsightSpec {
  return {
    name,
    description,
    uses: series,
    query: {
      kind: 'InsightVizNode',
      source: {
        kind: 'TrendsQuery',
        series: series.map(node),
        interval: 'day',
        dateRange: DATE_RANGE,
        trendsFilter: {
          display: options.display ?? 'ActionsLineGraph',
          ...(options.formula ? { formula: options.formula } : {}),
        },
      },
    },
  };
}

const MAIN_FUNNEL: EventName[] = [
  'app_installed',
  'onboarding_step_viewed',
  'paywall_viewed',
  'trial_started',
  'subscription_purchased',
];

export const GATE1_DASHBOARD = {
  name: 'Mooncatch - Gate 1',
  description:
    'Install to paid, by campaign and creative; trial to paid; D1/D7; AI cost, revenue and CAC per payer.',
  insights: [
    funnel(
      'Funnel by campaign',
      'Install -> onboarding -> paywall -> trial -> paid, by the MMP campaign.',
      MAIN_FUNNEL,
      'utm_campaign',
    ),
    funnel(
      'Funnel by creative',
      'The same funnel by creative (utm_content).',
      MAIN_FUNNEL,
      'utm_content',
    ),
    funnel(
      'Trial to paid',
      'Trials that became paid within 10 days.',
      ['trial_started', 'subscription_purchased'],
      undefined,
      10,
    ),
    funnel(
      'Paywall A/B: one free interpretation',
      'Sign-up -> first dream -> trial, by paywall variant.',
      ['user_signed_up', 'dream_created', 'trial_started'],
      'paywall_variant',
    ),
    {
      name: 'D1 / D7: telling dreams again',
      description: 'Of those who signed up, who told a dream on the following days.',
      uses: [{ event: 'user_signed_up' }, { event: 'dream_created' }],
      query: {
        kind: 'InsightVizNode',
        source: {
          kind: 'RetentionQuery',
          retentionFilter: {
            targetEntity: { id: 'user_signed_up', type: 'events' },
            returningEntity: { id: 'dream_created', type: 'events' },
            period: 'Day',
            totalIntervals: 8,
            retentionType: 'retention_first_time',
          },
          dateRange: DATE_RANGE,
        },
      },
    },
    trends(
      'AI cost per day',
      'Interpretations, images and voice-overs, in USD.',
      [
        { event: 'interpretation_ready', math: 'sum', property: 'costUsd' },
        { event: 'image_ready', math: 'sum', property: 'costUsd' },
        { event: 'audio_ready', math: 'sum', property: 'costUsd' },
      ],
      { formula: 'A+B+C' },
    ),
    trends(
      'AI cost per paying user',
      'AI spend over the users who paid in the period.',
      [
        { event: 'interpretation_ready', math: 'sum', property: 'costUsd' },
        { event: 'image_ready', math: 'sum', property: 'costUsd' },
        { event: 'audio_ready', math: 'sum', property: 'costUsd' },
        { event: 'subscription_purchased', math: 'dau' },
      ],
      { formula: '(A+B+C)/D', display: 'BoldNumber' },
    ),
    trends(
      'CAC per payer',
      'Ad spend (Meta, TikTok) over the users who paid in the period.',
      [
        { event: 'ad_spend_recorded', math: 'sum', property: 'spendUsd' },
        { event: 'subscription_purchased', math: 'dau' },
      ],
      { formula: 'A/B', display: 'BoldNumber' },
    ),
    trends('Ad spend per day', 'Imported from the networks.', [
      { event: 'ad_spend_recorded', math: 'sum', property: 'spendUsd' },
    ]),
    trends('Interpretation time (p75)', 'Milliseconds from telling to ready.', [
      { event: 'interpretation_ready', math: 'p75', property: 'latencyMs' },
    ]),
  ] satisfies InsightSpec[],
};
