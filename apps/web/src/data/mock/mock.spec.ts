import { describe, expect, it } from 'vitest';
import { ANALYSIS_STEP_COUNT, hasAccess } from '@dreamer/shared/web';
import { createMockGateways } from './index';
import { MockStore, freshState } from './store';

// Friday, 25 September 2026, 08:00.
let clock = new Date(2026, 8, 25, 8, 0).getTime();
const now = () => new Date(clock);

function setup() {
  const store = new MockStore(false, freshState(now()));
  const gateways = createMockGateways({ persist: false, latencyMs: 0, stepMs: 1000, now, store });
  return { store, gateways };
}

async function signUp(gateways: ReturnType<typeof setup>['gateways']) {
  await gateways.auth.requestMagicLink('anna@example.com', 'signup');
  return gateways.auth.completeSignIn(new URLSearchParams('mode=signup&token=demo'));
}

describe('mock gateways', () => {
  it('starts signed out and signs up through a magic link without a subscription', async () => {
    const { gateways } = setup();
    expect(await gateways.auth.session()).toBeNull();
    const session = await signUp(gateways);
    expect(session).toMatchObject({ user: { email: 'anna@example.com' }, hasAccess: false });
  });

  it('refuses a callback without a pending link', async () => {
    const { gateways } = setup();
    await expect(gateways.auth.completeSignIn(new URLSearchParams('token=old'))).rejects.toThrow(
      /expired/,
    );
  });

  it('grants access after checkout (trial on yearly)', async () => {
    const { gateways } = setup();
    await signUp(gateways);
    const { url } = await gateways.billing.startCheckout('YEARLY');
    expect(url).toBe('/checkout/success?plan=YEARLY');
    const subscription = await gateways.billing.subscription();
    expect(subscription.status).toBe('TRIALING');
    expect(hasAccess(subscription)).toBe(true);
    expect((await gateways.auth.session())?.hasAccess).toBe(true);
  });

  it('computes the design insights from the seeded journal', async () => {
    const { gateways } = setup();
    await signUp(gateways);
    expect((await gateways.insights.morningInsight())?.text).toBe(
      'Stairs appeared in 3 of your dreams this week.',
    );
    expect(await gateways.insights.month()).toMatchObject({
      monthName: 'September',
      dreamCount: 12,
      topSymbol: 'stairs',
    });
    expect((await gateways.insights.month()).emotions.map((e) => e.emotion)).toEqual([
      'ANXIETY',
      'CALM',
      'JOY',
      'CONFUSION',
      'FEAR',
    ]);
    expect((await gateways.insights.week()).count).toBe(3);
  });

  it('puts a recorded dream at the top of the journal once it is read (docs/06 M4)', async () => {
    const { gateways } = setup();
    await signUp(gateways);
    const { draftId } = await gateways.dreams.createDraft({
      transcript: 'I was swimming in a lake full of stars.',
      details: { emotions: ['CALM'], recurrence: 'NEVER', someoneSpecific: false },
    });

    expect(await gateways.dreams.analysisStatus(draftId)).toEqual({
      step: 0,
      status: 'ANALYZING',
      dreamId: null,
    });
    clock += 2500;
    expect((await gateways.dreams.analysisStatus(draftId)).step).toBe(2);
    clock += 2000;
    expect(await gateways.dreams.analysisStatus(draftId)).toEqual({
      step: ANALYSIS_STEP_COUNT,
      status: 'READY',
      dreamId: draftId,
    });

    const [latest] = await gateways.dreams.list();
    expect(latest).toMatchObject({
      id: draftId,
      title: 'I was swimming in a lake',
      emotions: ['CALM'],
      status: 'READY',
    });
    const dream = await gateways.dreams.get(draftId);
    expect(dream.interpretation?.lenses.PSYCHOLOGY.text).toMatch(/Endless stairs/);
  });

  it('saves notes and profile changes', async () => {
    const { gateways } = setup();
    await signUp(gateways);
    await gateways.dreams.updateNotes('dream-1', 'Work stress, for sure.');
    expect((await gateways.dreams.get('dream-1')).notes).toBe('Work stress, for sure.');
    const profile = await gateways.profile.update({ preferredLens: 'SPIRITUAL' });
    expect(profile.preferredLens).toBe('SPIRITUAL');
  });

  it('reports a missing dream or symbol as not found', async () => {
    const { gateways } = setup();
    await signUp(gateways);
    await expect(gateways.dreams.get('nope')).rejects.toThrow('Dream not found');
    await expect(gateways.library.symbol('nope')).rejects.toThrow('Symbol not found');
  });

  it('forgets everything when the account is deleted', async () => {
    const { gateways, store } = setup();
    await signUp(gateways);
    await gateways.dreams.updateNotes('dream-1', 'x');
    await gateways.profile.deleteAccount();
    expect(await gateways.auth.session()).toBeNull();
    expect(store.read().dreams[0]?.notes).toBe('');
  });
});
