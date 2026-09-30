import { describe, expect, it } from 'vitest';
import { EVENT_NAMES, TRACKING_PLAN, analyticsProperties, textLengthBucket } from './tracking';

describe('tracking plan', () => {
  it('uses snake_case names and says who sends each event and where it goes', () => {
    for (const name of EVENT_NAMES) {
      expect(name).toMatch(/^[a-z]+(_[a-z0-9]+)*$/);
      expect(TRACKING_PLAN[name].destinations.length).toBeGreaterThan(0);
      expect(TRACKING_PLAN[name].description.length).toBeGreaterThan(10);
    }
  });

  it('validates properties and drops unknown ones', () => {
    expect(
      analyticsProperties('user_signed_up', { method: 'apple', paywallVariant: 'hard', extra: 1 }),
    ).toEqual({ method: 'apple', paywallVariant: 'hard' });
    expect(() =>
      analyticsProperties('user_signed_up', { method: 'facebook', paywallVariant: 'hard' }),
    ).toThrow();
  });

  it('refuses personal content in any event', () => {
    expect(() =>
      analyticsProperties('dream_created', { text: 'I was flying', hasDetails: true }),
    ).toThrow(/personal fields: text/);
    expect(() =>
      analyticsProperties('user_signed_up', { method: 'email', email: 'a@b.c' }),
    ).toThrow(/email/);
  });

  it('buckets text length instead of sending the text', () => {
    expect([textLengthBucket(40), textLengthBucket(300), textLengthBucket(2000)]).toEqual([
      'short',
      'medium',
      'long',
    ]);
  });
});
