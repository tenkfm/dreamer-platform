import { describe, expect, it, vi } from 'vitest';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsService', () => {
  it('sends plan events with validated properties', () => {
    const service = new AnalyticsService();
    const capture = vi.fn();
    service.use({ capture });
    service.capture('user-1', 'user_signed_up', { method: 'apple' });
    expect(capture).toHaveBeenCalledWith('user-1', 'user_signed_up', { method: 'apple' });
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
        // @ts-expect-error - personal content is not a property of any event
        text: 'I was flying',
      }),
    ).not.toThrow();
    expect(capture).not.toHaveBeenCalled();
  });
});
