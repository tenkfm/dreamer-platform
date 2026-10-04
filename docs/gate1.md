# Gate 1 dashboard (BE-09.4)

The Gate 1 decision (30.11) is made on the funnel and the unit economics. Four sources feed it:
installs and attribution from the MMP, revenue from RevenueCat, AI cost from `ai_usage`, spend
from the ad networks. They meet in two places.

## PostHog: "Mooncatch - Gate 1"

Defined in code (`apps/api/src/analytics/gate1-dashboard.ts`, events typed by the tracking plan):

| Insight                                  | Question                                                                                                           |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Funnel by campaign / by creative         | install -> onboarding -> paywall -> trial -> paid, split by `utm_campaign` / `utm_content` (MMP person properties) |
| Trial to paid                            | trials that paid within 10 days                                                                                    |
| Paywall A/B                              | sign-up -> first dream -> trial, by `paywall_variant`                                                              |
| D1 / D7                                  | who comes back to tell a dream                                                                                     |
| AI cost per day, AI cost per paying user | from `costUsd` on interpretation / image / voice events                                                            |
| CAC per payer, ad spend per day          | from `ad_spend_recorded`                                                                                           |
| Interpretation time (p75)                | `latencyMs`                                                                                                        |

- `pnpm --filter @dreamer/api posthog:dashboard` shows the definition; `--apply` creates it in the
  project (`POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID`) and on later runs adds only missing
  insights. Creating it is an action in Tony's PostHog project - on his go-ahead.
- Needed outside the code (Tony): the MMP -> PostHog integration with campaign and creative as
  person properties (`utm_campaign`, `utm_content`); RevenueCat's PostHog integration (revenue
  events and amounts).

## Ad spend

`pnpm --filter @dreamer/api ad-spend:import --file=<export.csv> --network=meta|tiktok [--to-posthog]`

- reads the canonical CSV (`date,network,campaign,creative,spend_usd,installs`) or a Meta /
  TikTok Ads Manager export as is (USD), upserts `ad_spend` per day, network, campaign and
  creative, and with `--to-posthog` sends each row as `ad_spend_recorded` dated to its day (send a
  day once: PostHog does not deduplicate). Daily: run it each morning on the previous day's
  exports; the networks' APIs can replace the CSV once their tokens exist.

## Admin: Gate 1 report

`/admin/reports/gate1?from&to` (AI usage -> Gate 1 report) - from our own data, no exports:
sign-ups by paywall variant, told a dream, trials, direct purchases, trial -> paid, new payers,
D1 / D7, ad spend by network, CAC per new payer, AI cost and AI cost per paying user, and revenue
estimated at list prices (RevenueCat has the real figure). Installs and campaigns are only in
PostHog.
