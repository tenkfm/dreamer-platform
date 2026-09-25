import { Injectable } from '@nestjs/common';
import { posthogAppHost } from '../analytics/posthog-host';
import { AppConfigService } from '../config/app-config.service';

/**
 * PostHog's private API, for the one thing the capture key cannot do: delete
 * a person and their events when the account is deleted (GDPR). Needs a
 * personal API key and the project id; skipped without them.
 */
@Injectable()
export class PostHogAdminClient {
  constructor(private readonly config: AppConfigService) {}

  get configured(): boolean {
    return this.config.warnIfMissing(
      'PostHog person deletion',
      'POSTHOG_PERSONAL_API_KEY',
      'POSTHOG_PROJECT_ID',
    );
  }

  async deletePerson(distinctId: string): Promise<'done' | 'skipped'> {
    if (!this.configured) return 'skipped';
    const base = `${posthogAppHost(this.config.get('POSTHOG_HOST'))}/api/projects/${this.config.get('POSTHOG_PROJECT_ID')}/persons`;
    const headers = { Authorization: `Bearer ${this.config.get('POSTHOG_PERSONAL_API_KEY')}` };
    const found = await fetch(`${base}/?distinct_id=${encodeURIComponent(distinctId)}`, {
      headers,
      signal: AbortSignal.timeout(10_000),
    });
    if (!found.ok) throw new Error(`PostHog person lookup failed: HTTP ${found.status}`);
    const { results } = (await found.json()) as { results?: Array<{ id: string | number }> };
    for (const person of results ?? []) {
      const res = await fetch(`${base}/${person.id}/?delete_events=true`, {
        method: 'DELETE',
        headers,
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok && res.status !== 404)
        throw new Error(`PostHog person delete failed: HTTP ${res.status}`);
    }
    return 'done';
  }
}
