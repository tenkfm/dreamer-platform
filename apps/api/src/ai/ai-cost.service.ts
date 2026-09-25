import { Injectable } from '@nestjs/common';
import { Prisma, type AiKind } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface CostPeriod {
  from: Date;
  /** Exclusive. */
  to: Date;
}

export interface UserCost {
  /** Null for the calls of deleted accounts (kept as aggregate cost history). */
  userId: string | null;
  calls: number;
  failedCalls: number;
  interpretations: number;
  costUsd: number;
  /** Subscription status now - "none" when there never was one. */
  subscription: string;
}

export interface DayCost {
  /** UTC day, "2026-05-12". */
  day: string;
  kind: AiKind;
  calls: number;
  failedCalls: number;
  costUsd: number;
}

export interface CostSummary {
  costUsd: number;
  calls: number;
  /** Users with at least one AI call in the period. */
  users: number;
  interpretations: number;
  costPerInterpretation: number;
  /** Paid access now (active, grace period, cancelled but not expired) - trials excluded. */
  payingUsers: number;
  /** The Gate 1 number: AI cost of the period over the paying users. */
  costPerPayingUser: number;
}

// Access paid for right now; trialing is premium but not paying.
const PAYING = Prisma.sql`(s.status IN ('active', 'gracePeriod') OR (s.status = 'cancelled' AND s."expiresAt" > now()))`;

const num = (value: unknown) => Number(value ?? 0);

/**
 * Cost aggregates over ai_usage for the admin and the Gate 1 report. Raw SQL:
 * the grouping by day and the join with subscriptions are one query each
 * instead of loading every row.
 */
@Injectable()
export class AiCostService {
  constructor(private readonly prisma: PrismaService) {}

  async perUser({ from, to }: CostPeriod, limit = 100): Promise<UserCost[]> {
    const rows = await this.prisma.$queryRaw<Array<Record<string, unknown>>>`
      SELECT u."userId" AS "userId",
             count(*) AS calls,
             count(*) FILTER (WHERE NOT u.success) AS "failedCalls",
             count(DISTINCT u."dreamId") FILTER (WHERE u.kind = 'interpret' AND u.success) AS interpretations,
             sum(u."costUsd") AS "costUsd",
             coalesce(max(s.status::text), 'none') AS subscription
        FROM ai_usage u
        LEFT JOIN subscriptions s ON s."userId" = u."userId"
       WHERE u."createdAt" >= ${from} AND u."createdAt" < ${to}
       GROUP BY u."userId"
       ORDER BY sum(u."costUsd") DESC
       LIMIT ${limit}`;
    return rows.map((r) => ({
      userId: (r.userId as string | null) ?? null,
      calls: num(r.calls),
      failedCalls: num(r.failedCalls),
      interpretations: num(r.interpretations),
      costUsd: num(r.costUsd),
      subscription: String(r.subscription),
    }));
  }

  async perDay({ from, to }: CostPeriod): Promise<DayCost[]> {
    const rows = await this.prisma.$queryRaw<Array<Record<string, unknown>>>`
      SELECT to_char(date_trunc('day', u."createdAt"), 'YYYY-MM-DD') AS day,
             u.kind::text AS kind,
             count(*) AS calls,
             count(*) FILTER (WHERE NOT u.success) AS "failedCalls",
             sum(u."costUsd") AS "costUsd"
        FROM ai_usage u
       WHERE u."createdAt" >= ${from} AND u."createdAt" < ${to}
       GROUP BY 1, 2
       ORDER BY 1, 2`;
    return rows.map((r) => ({
      day: String(r.day),
      kind: r.kind as AiKind,
      calls: num(r.calls),
      failedCalls: num(r.failedCalls),
      costUsd: num(r.costUsd),
    }));
  }

  async summary({ from, to }: CostPeriod): Promise<CostSummary> {
    const [usage] = await this.prisma.$queryRaw<Array<Record<string, unknown>>>`
      SELECT coalesce(sum(u."costUsd"), 0) AS "costUsd",
             count(*) AS calls,
             count(DISTINCT u."userId") AS users,
             count(DISTINCT u."dreamId") FILTER (WHERE u.kind = 'interpret' AND u.success) AS interpretations
        FROM ai_usage u
       WHERE u."createdAt" >= ${from} AND u."createdAt" < ${to}`;
    const [paying] = await this.prisma.$queryRaw<Array<Record<string, unknown>>>`
      SELECT count(*) AS n FROM subscriptions s WHERE ${PAYING}`;
    const costUsd = num(usage?.costUsd);
    const interpretations = num(usage?.interpretations);
    const payingUsers = num(paying?.n);
    return {
      costUsd,
      calls: num(usage?.calls),
      users: num(usage?.users),
      interpretations,
      costPerInterpretation: interpretations ? costUsd / interpretations : 0,
      payingUsers,
      costPerPayingUser: payingUsers ? costUsd / payingUsers : 0,
    };
  }
}
