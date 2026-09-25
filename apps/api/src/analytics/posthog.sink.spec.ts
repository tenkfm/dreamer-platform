import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gunzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AnalyticsService } from './analytics.service';
import { PostHogSink } from './posthog.sink';

describe('PostHogSink', () => {
  let server: Server;
  let host: string;
  const batches: Array<{ api_key: string; batch: Array<Record<string, unknown>> }> = [];

  beforeAll(async () => {
    server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        let body = Buffer.concat(chunks);
        if (req.headers['content-encoding'] === 'gzip') body = gunzipSync(body);
        if (req.url?.startsWith('/batch')) batches.push(JSON.parse(body.toString()));
        res.setHeader('Content-Type', 'application/json');
        res.end('{}');
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    host = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  it('sends validated server events and person properties under the user id, without GeoIP', async () => {
    const analytics = new AnalyticsService();
    const sink = new PostHogSink('phc_test_key', host, { flushAt: 1 });
    analytics.use(sink);

    analytics.capture('user-1', 'user_signed_up', { method: 'apple', paywallVariant: 'oneFree' });
    analytics.identify('user-1', { paywall_variant: 'oneFree' });
    // Refused by the plan: never reaches PostHog.
    analytics.capture('user-1', 'dream_created', { text: 'I was flying' } as never);
    await analytics.onApplicationShutdown();

    const events = batches.flatMap((b) => b.batch);
    expect(batches[0]!.api_key).toBe('phc_test_key');
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      event: 'user_signed_up',
      distinct_id: 'user-1',
      properties: { method: 'apple', paywallVariant: 'oneFree', $geoip_disable: true },
    });
    expect(events[1]).toMatchObject({
      event: '$identify',
      distinct_id: 'user-1',
      properties: { $set: { paywall_variant: 'oneFree' } },
    });
    expect(JSON.stringify(events)).not.toContain('I was flying');
  });
});
