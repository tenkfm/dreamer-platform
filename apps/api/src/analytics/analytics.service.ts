import { Injectable, Logger } from '@nestjs/common';
import {
  analyticsProperties,
  PERSON_PROPERTIES,
  type EventProperties,
  type PersonProperties,
  type ServerEventName,
} from '@dreamer/shared';

/** Where accepted events go. PostHog in BE-09.2; nowhere (debug log) until a key is configured. */
export interface AnalyticsSink {
  capture(
    distinctId: string,
    event: ServerEventName,
    properties: Record<string, unknown>,
    timestamp?: Date,
  ): void;
  /** Person properties (`$set`) - only those of PERSON_PROPERTIES. */
  identify?(distinctId: string, properties: Record<string, unknown>): void;
  shutdown?(): Promise<void>;
}

/**
 * The only way the API sends analytics. Accepts nothing but the server events
 * of the tracking plan (@dreamer/shared), validates their properties and
 * refuses personal content - a violation is logged as a bug and dropped, never
 * sent and never thrown into the request that caused it.
 */
@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);
  private sink: AnalyticsSink = {
    capture: (distinctId, event) => this.logger.debug(`[analytics] ${event} for ${distinctId}`),
  };

  use(sink: AnalyticsSink): void {
    this.sink = sink;
  }

  /** `distinctId` is the user id - the same id the app identifies with. */
  capture<E extends ServerEventName>(
    distinctId: string,
    event: E,
    properties: EventProperties<E>,
    /** When it happened, if not now (imported history). */
    timestamp?: Date,
  ): void {
    try {
      const clean = analyticsProperties(event, properties) as Record<string, unknown>;
      this.sink.capture(distinctId, event, clean, timestamp);
    } catch (error) {
      this.logger.error(`Analytics event ${event} dropped: ${(error as Error).message}`);
    }
  }

  /** Sets person properties (the paywall variant) - validated like the events. */
  identify(distinctId: string, properties: Partial<PersonProperties>): void {
    try {
      const clean = PERSON_PROPERTIES.partial().strict().parse(properties);
      this.sink.identify?.(distinctId, clean);
    } catch (error) {
      this.logger.error(`Person properties dropped: ${(error as Error).message}`);
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.sink.shutdown?.();
  }
}
