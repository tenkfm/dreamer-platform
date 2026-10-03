import { describe, expect, it } from 'vitest';
import { bannerFor, pixelsAllowed, regionOf } from './consent-rules';

describe('cookie consent', () => {
  it('asks first in the EU, the UK and Switzerland, and for an unknown country', () => {
    for (const c of ['PL', 'de', 'GB', 'CH', 'NO', 'XX', 'T1', '', null])
      expect(regionOf(c)).toBe('opt-in');
    for (const c of ['US', 'CA', 'AU', 'BR']) expect(regionOf(c)).toBe('opt-out');
  });

  it('opt-in: no pixel before "Accept", the consent banner until a choice', () => {
    expect(pixelsAllowed('opt-in', null, false)).toBe(false);
    expect(bannerFor('opt-in', null, false)).toBe('consent');
    expect(pixelsAllowed('opt-in', 'granted', false)).toBe(true);
    expect(pixelsAllowed('opt-in', 'denied', false)).toBe(false);
    expect(bannerFor('opt-in', 'granted', false)).toBeNull();
  });

  it('opt-out: pixels with the page and a notice; "Opt out" or GPC stops them', () => {
    expect(pixelsAllowed('opt-out', null, false)).toBe(true);
    expect(bannerFor('opt-out', null, false)).toBe('notice');
    expect(pixelsAllowed('opt-out', 'denied', false)).toBe(false);
    expect(pixelsAllowed('opt-out', null, true)).toBe(false);
    expect(bannerFor('opt-out', null, true)).toBeNull();
  });
});
