import { describe, expect, it } from 'vitest';
import type { Session } from '@dreamer/shared/web';
import { appAccess, entryPath } from './rules';

const session = (hasAccess: boolean): Session => ({
  user: { id: 'u', email: 'anna@example.com', name: 'Anna' },
  hasAccess,
});

describe('entryPath', () => {
  it('sends visitors to the welcome, subscribers to Today and the rest to the paywall', () => {
    expect(entryPath({ session: null, paywallMode: 'hard', paywallDismissed: false })).toBe(
      '/welcome',
    );
    expect(
      entryPath({ session: session(true), paywallMode: 'hard', paywallDismissed: false }),
    ).toBe('/today');
    expect(
      entryPath({ session: session(false), paywallMode: 'hard', paywallDismissed: true }),
    ).toBe('/paywall');
  });

  it('lets a dismissed soft paywall through', () => {
    expect(
      entryPath({ session: session(false), paywallMode: 'soft', paywallDismissed: true }),
    ).toBe('/today');
    expect(
      entryPath({ session: session(false), paywallMode: 'soft', paywallDismissed: false }),
    ).toBe('/paywall');
  });
});

describe('appAccess', () => {
  it('requires a session first', () => {
    expect(appAccess({ session: null, paywallMode: 'soft', paywallDismissed: true })).toBe(
      'sign-in',
    );
  });

  it('keeps the hard paywall hard', () => {
    expect(
      appAccess({ session: session(false), paywallMode: 'hard', paywallDismissed: true }),
    ).toBe('paywall');
    expect(
      appAccess({ session: session(true), paywallMode: 'hard', paywallDismissed: false }),
    ).toBe('allow');
  });

  it('opens the app after a soft paywall was closed', () => {
    expect(
      appAccess({ session: session(false), paywallMode: 'soft', paywallDismissed: true }),
    ).toBe('allow');
  });
});
