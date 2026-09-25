import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PLANS, planForProduct } from '@dreamer/shared';
import { AiCostService, type CostPeriod } from '../ai/ai-cost.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { PrismaService } from '../prisma/prisma.service';
import type { AdSpendRow } from './ad-spend-csv';

export interface Gate1Report {
  period: { from: string; to: string };
  signUps: number;
  signUpsByVariant: Record<string, number>;
  /** Signed up in the period and told at least one dream. */
  activated: number;
  trialsStarted: number;
  directPurchases: number;
  trialConversions: number;
  /** Conversions over trials started in the same period (a cohort estimate). */
  trialToPaid: number | null;
  /** Signed up in the period and paying now. */
  newPayers: number;
  payingNow: number;
  /** Share of sign-ups (old enough) who told a dream on day 1 / day 7 after signing up. */
  d1: number | null;
  d7: number | null;
  adSpendUsd: number;
  adSpendByNetwork: Record<string, number>;
  cacPerPayer: number | null;
  aiCostUsd: number;
  aiCostPerPayingUser: number;
  /** At list prices, before store fees and tax - RevenueCat has the real figure. */
  estimatedRevenueUsd: number;
}

/** Spend is nobody's: one PostHog person for all of it. */
export const MARKETING_DISTINCT_ID = 'dreamer-marketing';

const PAYING = Prisma.sql`(s."status" IN ('active', 'gracePeriod') OR (s."status" = 'cancelled' AND s."expiresAt" > now()))`;
const n = (v: unknown) => Number(v ?? 0);
const ratio = (a: number, b: number) => (b > 0 ? a / b : null);

/**
 * The Gate 1 questions our own data can answer: from sign-up to paid, D1/D7,
 * AI cost and CAC per payer. Installs and attribution (campaign, creative)
 * come from the MMP into PostHog - that half is the PostHog dashboard.
 */
@Injectable()
export class Gate1ReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cost: AiCostService,
    private readonly analytics: AnalyticsService,
  ) {}

  /** Into the report's table, and (`toPostHog`) as dated events for the PostHog dashboard. */
  async importAdSpend(rows: AdSpendRow[], { toPostHog = false } = {}): Promise<number> {
    for (const r of rows) {
      if (toPostHog)
        this.analytics.capture(
          MARKETING_DISTINCT_ID,
          'ad_spend_recorded',
          {
            network: r.network,
            campaign: r.campaign,
            creative: r.creative,
            spendUsd: r.spendUsd,
            date: r.date,
          },
          new Date(`${r.date}T12:00:00Z`),
        );
      const data = { spendUsd: r.spendUsd, installs: r.installs, importedAt: new Date() };
      await this.prisma.adSpend.upsert({
        where: {
          date_network_campaign_creative: {
            date: new Date(`${r.date}T00:00:00Z`),
            network: r.network,
            campaign: r.campaign,
            creative: r.creative,
          },
        },
        create: {
          date: new Date(`${r.date}T00:00:00Z`),
          network: r.network,
          campaign: r.campaign,
          creative: r.creative,
          ...data,
        },
        update: data,
      });
    }
    return rows.length;
  }

  async report({ from, to }: CostPeriod, now = new Date()): Promise<Gate1Report> {
    const q = <T>(sql: Prisma.Sql) => this.prisma.$queryRaw<T[]>(sql);

    const variants = await q<{ variant: string | null; users: bigint }>(Prisma.sql`
      SELECT u."abVariant" AS variant, count(*) AS users FROM "users" u
       WHERE u."createdAt" >= ${from} AND u."createdAt" < ${to} GROUP BY 1`);
    const signUps = variants.reduce((sum, v) => sum + n(v.users), 0);

    const [cohort] = await q<Record<string, bigint>>(Prisma.sql`
      SELECT
        count(*) FILTER (WHERE EXISTS (SELECT 1 FROM "dreams" d WHERE d."userId" = u."id")) AS activated,
        count(*) FILTER (WHERE EXISTS (SELECT 1 FROM "subscriptions" s WHERE s."userId" = u."id" AND ${PAYING})) AS "newPayers",
        count(*) FILTER (WHERE u."createdAt" <= ${new Date(now.getTime() - 2 * 86_400_000)}) AS "d1Base",
        count(*) FILTER (WHERE u."createdAt" <= ${new Date(now.getTime() - 2 * 86_400_000)} AND EXISTS (
          SELECT 1 FROM "dreams" d WHERE d."userId" = u."id"
             AND d."createdAt" >= u."createdAt" + interval '1 day' AND d."createdAt" < u."createdAt" + interval '2 days')) AS d1,
        count(*) FILTER (WHERE u."createdAt" <= ${new Date(now.getTime() - 8 * 86_400_000)}) AS "d7Base",
        count(*) FILTER (WHERE u."createdAt" <= ${new Date(now.getTime() - 8 * 86_400_000)} AND EXISTS (
          SELECT 1 FROM "dreams" d WHERE d."userId" = u."id"
             AND d."createdAt" >= u."createdAt" + interval '7 days' AND d."createdAt" < u."createdAt" + interval '8 days')) AS d7
      FROM "users" u WHERE u."createdAt" >= ${from} AND u."createdAt" < ${to}`);

    const [store] = await q<Record<string, bigint>>(Prisma.sql`
      SELECT
        count(DISTINCT e."userId") FILTER (WHERE e."type" = 'INITIAL_PURCHASE' AND e."payload"->>'period_type' = 'TRIAL') AS trials,
        count(DISTINCT e."userId") FILTER (WHERE e."type" = 'INITIAL_PURCHASE' AND coalesce(e."payload"->>'period_type', '') <> 'TRIAL') AS direct,
        count(DISTINCT e."userId") FILTER (WHERE e."type" = 'RENEWAL' AND (e."payload"->>'is_trial_conversion')::boolean) AS conversions
      FROM "revenuecat_events" e
      WHERE e."eventAt" >= ${from} AND e."eventAt" < ${to} AND e."outcome" IN ('applied', 'stale')`);

    // Charges at list price: direct purchases and every renewal (a trial conversion is the first).
    const charges = await q<{ product: string | null; charges: bigint }>(Prisma.sql`
      SELECT e."payload"->>'product_id' AS product, count(*) AS charges FROM "revenuecat_events" e
       WHERE e."eventAt" >= ${from} AND e."eventAt" < ${to} AND e."outcome" IN ('applied', 'stale')
         AND (e."type" = 'RENEWAL' OR (e."type" = 'INITIAL_PURCHASE' AND coalesce(e."payload"->>'period_type', '') <> 'TRIAL'))
       GROUP BY 1`);
    const estimatedRevenueUsd = charges.reduce((sum, c) => {
      const plan = planForProduct(c.product);
      return sum + (plan ? PLANS[plan].priceUsd * n(c.charges) : 0);
    }, 0);

    const spend = await q<{ network: string; usd: Prisma.Decimal }>(Prisma.sql`
      SELECT "network", sum("spendUsd") AS usd FROM "ad_spend"
       WHERE "date" >= ${from}::date AND "date" < ${to}::date GROUP BY 1`);
    const adSpendByNetwork = Object.fromEntries(spend.map((s) => [s.network, n(s.usd)]));
    const adSpendUsd = spend.reduce((sum, s) => sum + n(s.usd), 0);

    const ai = await this.cost.summary({ from, to });
    const trialsStarted = n(store?.trials);
    const trialConversions = n(store?.conversions);
    const newPayers = n(cohort?.newPayers);
    return {
      period: { from: from.toISOString(), to: to.toISOString() },
      signUps,
      signUpsByVariant: Object.fromEntries(
        variants.map((v) => [v.variant ?? 'unassigned', n(v.users)]),
      ),
      activated: n(cohort?.activated),
      trialsStarted,
      directPurchases: n(store?.direct),
      trialConversions,
      trialToPaid: ratio(trialConversions, trialsStarted),
      newPayers,
      payingNow: ai.payingUsers,
      d1: ratio(n(cohort?.d1), n(cohort?.d1Base)),
      d7: ratio(n(cohort?.d7), n(cohort?.d7Base)),
      adSpendUsd,
      adSpendByNetwork,
      cacPerPayer: ratio(adSpendUsd, newPayers),
      aiCostUsd: ai.costUsd,
      aiCostPerPayingUser: ai.costPerPayingUser,
      estimatedRevenueUsd: Math.round(estimatedRevenueUsd * 100) / 100,
    };
  }
}
