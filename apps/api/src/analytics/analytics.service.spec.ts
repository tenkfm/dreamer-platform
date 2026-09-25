import { describe, expect, it, vi } from 'vitest';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsService', () => {
  it('sends plan events with validated properties', () => {
    const service = new AnalyticsService();
    const capture = vi.fn();
    service.use({ capture });
    service.capture('user-1', 'user_signed_up', { method: 'apple', paywallVariant: 'hard' });
    expect(capture).toHaveBeenCalledWith(
      'user-1',
      'user_signed_up',
      { method: 'apple', paywallVariant: 'hard' },
      undefined,
    );
  });

  it('drops an event carrying personal content instead of sending or throwing', () => {
    const service = new AnalyticsService();
    const capture = vi.fn();
    service.use({ capture });
    expect(() =>
      service.capture('user-1', 'dream_created', {
        hasDetails: true,
        emotions: [],
        textLength: 'short',
        viaStt: false,
        free: false,
        paywallVariant: 'hard',
        // @ts-expect-error - personal content is not a property of any event
        text: 'I was flying',
      }),
    ).not.toThrow();
    expect(capture).not.toHaveBeenCalled();
  });

  it('sets only the known person properties', () => {
    const service = new AnalyticsService();
    const identify = vi.fn();
    service.use({ capture: vi.fn(), identify });
    service.identify('user-1', { paywall_variant: 'oneFree' });
    expect(identify).toHaveBeenCalledWith('user-1', { paywall_variant: 'oneFree' });
    // @ts-expect-error - an email is never a person property here
    service.identify('user-1', { email: 'anna@example.com' });
    expect(identify).toHaveBeenCalledTimes(1);
  });
});
