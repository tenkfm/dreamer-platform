import { PostHog } from 'posthog-node';
import type { AnalyticsSink } from './analytics.service';

/**
 * Server events to PostHog, under the same distinct id the app uses (the
 * user id), so client and server events make one timeline per person.
 * GeoIP is off: the server's own IP would place every user in the data
 * centre. Events are batched and flushed on shutdown.
 */
export class PostHogSink implements AnalyticsSink {
  private readonly client: PostHog;

  constructor(apiKey: string, host: string, options: { flushAt?: number } = {}) {
    this.client = new PostHog(apiKey, {
      host,
      flushAt: options.flushAt ?? 20,
      flushInterval: 10_000,
      disableGeoip: true,
    });
  }

  capture(
    distinctId: string,
    event: string,
    properties: Record<string, unknown>,
    timestamp?: Date,
  ): void {
    this.client.capture({ distinctId, event, properties, ...(timestamp ? { timestamp } : {}) });
  }

  identify(distinctId: string, properties: Record<string, unknown>): void {
    this.client.identify({ distinctId, properties: { $set: properties } });
  }

  shutdown(): Promise<void> {
    return this.client.shutdown();
  }
}
