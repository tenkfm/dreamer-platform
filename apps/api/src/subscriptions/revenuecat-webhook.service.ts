import { Injectable, Logger } from '@nestjs/common';
import { Prisma, type Subscription } from '@prisma/client';
import type { RevenueCatEvent, RevenueCatWebhookResult, SubscriptionStatus } from '@dreamer/shared';
import { AnalyticsService } from '../analytics/analytics.service';
import { PrismaService } from '../prisma/prisma.service';
import { applyEvent, NO_SUBSCRIPTION, type SubscriptionState } from './subscription-state';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Tx = Prisma.TransactionClient;

export function toState(row: Subscription | null): SubscriptionState | null {
  if (!row) return null;
  return {
    status: row.status as SubscriptionStatus,
    plan: row.plan,
    productId: row.productId,
    store: row.store,
    periodType: row.periodType,
    expiresAt: row.expiresAt,
    willRenew: row.willRenew,
    environment: row.environment,
    lastEventAt: row.lastEventAt,
  };
}

/**
 * Applies RevenueCat webhooks to the subscriptions table.
 *
 * One transaction per event: the journal row goes in first and its primary
 * key (the event id) makes a redelivery a no-op; a per-user advisory lock
 * orders concurrent events of one subscriber, so the "older than the last
 * applied" check cannot race.
 */
@Injectable()
export class RevenueCatWebhookService {
  private readonly logger = new Logger(RevenueCatWebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly analytics: AnalyticsService,
  ) {}

  async handle(event: RevenueCatEvent): Promise<RevenueCatWebhookResult> {
    const changes: Array<{ userId: string; state: SubscriptionState }> = [];
    try {
      const outcome = await this.prisma.$transaction(async (tx) => {
        const userId = await this.resolveUser(tx, this.candidates(event));
        await this.journal(tx, event, userId, 'pending');

        let result: RevenueCatWebhookResult['outcome'];
        let reason = '';
        if (event.type === 'TRANSFER') {
          result = await this.transfer(tx, event, changes);
        } else if (!userId) {
          result = 'unknown_user';
        } else {
          await this.lock(tx, userId);
          const current = toState(await tx.subscription.findUnique({ where: { userId } }));
          const applied = applyEvent(current, event);
          result = applied.outcome;
          if (applied.outcome === 'applied') {
            await this.save(tx, userId, applied.next);
            changes.push({ userId, state: applied.next });
          } else {
            reason = applied.reason;
          }
        }
        await tx.revenueCatEvent.update({ where: { id: event.id }, data: { outcome: result } });
        if (result !== 'applied')
          this.logger.log(
            `RevenueCat ${event.type} ${event.id}: ${result}${reason ? ` (${reason})` : ''}`,
          );
        return result;
      });
      for (const { userId, state } of changes) this.track(userId, state, event);
      return { outcome };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        return { outcome: 'duplicate' };
      throw error;
    }
  }

  /** The app sets appUserID = our user id; RevenueCat may also list it as an alias. */
  private candidates(event: RevenueCatEvent): string[] {
    return [event.app_user_id, event.original_app_user_id, ...(event.aliases ?? [])].filter(
      (id): id is string => !!id && UUID.test(id),
    );
  }

  private async resolveUser(tx: Tx, ids: string[]): Promise<string | null> {
    if (ids.length === 0) return null;
    const users = await tx.user.findMany({ where: { id: { in: ids } }, select: { id: true } });
    // Keep RevenueCat's order: app_user_id first.
    return ids.find((id) => users.some((u) => u.id === id)) ?? null;
  }

  private async journal(tx: Tx, event: RevenueCatEvent, userId: string | null, outcome: string) {
    // Subscriber attributes may hold the email, the name, the phone - never stored.
    const { subscriber_attributes: _attributes, ...payload } = event as RevenueCatEvent & {
      subscriber_attributes?: unknown;
    };
    await tx.revenueCatEvent.create({
      data: {
        id: event.id,
        type: event.type,
        appUserId: event.app_user_id ?? event.original_app_user_id ?? '',
        userId,
        environment: event.environment,
        eventAt: new Date(event.event_timestamp_ms),
        outcome,
        payload: payload as Prisma.InputJsonValue,
      },
    });
  }

  private lock(tx: Tx, userId: string) {
    return tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`subscription:${userId}`}))`;
  }

  private save(tx: Tx, userId: string, state: SubscriptionState) {
    return tx.subscription.upsert({
      where: { userId },
      create: { userId, ...state },
      update: state,
    });
  }

  /**
   * The purchases moved to another app user (restore on a second account).
   * The old owners lose access; the new one takes over their state. When no
   * old state is known, the premium check asks RevenueCat directly (BE-06.2).
   */
  private async transfer(
    tx: Tx,
    event: RevenueCatEvent,
    changes: Array<{ userId: string; state: SubscriptionState }>,
  ): Promise<RevenueCatWebhookResult['outcome']> {
    const eventAt = new Date(event.event_timestamp_ms);
    const from = (event.transferred_from ?? []).filter((id) => UUID.test(id));
    const to = await this.resolveUser(
      tx,
      (event.transferred_to ?? []).filter((id) => UUID.test(id)),
    );
    const owners = from.length
      ? await tx.user.findMany({ where: { id: { in: from } }, select: { id: true } })
      : [];
    if (!to && owners.length === 0) return 'unknown_user';

    let carried: SubscriptionState | null = null;
    for (const { id } of owners) {
      await this.lock(tx, id);
      const state = toState(await tx.subscription.findUnique({ where: { userId: id } }));
      if (state && state.status !== 'none' && !carried) carried = state;
      if (state) {
        const cleared = { ...NO_SUBSCRIPTION, lastEventAt: eventAt };
        await this.save(tx, id, cleared);
        changes.push({ userId: id, state: cleared });
      }
    }
    if (to && carried) {
      await this.lock(tx, to);
      const moved = { ...carried, environment: event.environment, lastEventAt: eventAt };
      await this.save(tx, to, moved);
      changes.push({ userId: to, state: moved });
    }
    return 'applied';
  }

  private track(userId: string, state: SubscriptionState, event: RevenueCatEvent) {
    this.analytics.capture(userId, 'subscription_changed', {
      status: state.status,
      plan: state.plan,
      store: state.store,
      rcEvent: event.type,
      isTrial: state.periodType === 'trial',
    });
  }
}
