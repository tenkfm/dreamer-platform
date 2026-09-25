import {
  ANALYSIS_STEP_COUNT,
  DraftInputSchema,
  LIBRARY_SYMBOLS,
  PLANS,
  ProfilePatchSchema,
  computeMonthSummary,
  computeMorningInsight,
  computeWeekStrip,
  hasAccess,
  searchSymbols,
  type Dream,
  type DreamSummary,
  type Session,
} from '@dreamer/shared/web';
import { NotFoundError, type Gateways } from '../contracts';
import { HOUSE_INTERPRETATION, titleFromTranscript } from './seed';
import { MockStore, freshState, subscribed } from './store';

export interface MockOptions {
  /** Keep state in localStorage (off in tests). */
  persist?: boolean;
  /** Simulated network latency in ms. */
  latencyMs?: number;
  /** One analysis step every this many ms (the design says 1.3 s). */
  stepMs?: number;
  now?: () => Date;
  store?: MockStore;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const toSummary = ({
  id,
  title,
  createdAt,
  emotions,
  imageUrl,
  symbolKeys,
  status,
}: Dream): DreamSummary => ({
  id,
  title,
  createdAt,
  emotions,
  imageUrl,
  symbolKeys,
  status,
});

/**
 * In-browser implementation of every gateway, seeded with the design content.
 * It behaves like the API would - sessions, a hard paywall, analysis progress,
 * insights computed from the journal - so the whole product is clickable
 * before the backend exists.
 *
 * Dev switches in the URL: `?mock=subscribed` jumps straight into the app,
 * `?mock=reset` starts over from a fresh, signed-out visitor.
 */
export function createMockGateways({
  persist = true,
  latencyMs = 220,
  stepMs = 1300,
  now = () => new Date(),
  store = new MockStore(persist),
}: MockOptions = {}): Gateways {
  const net = <T>(value: () => T, ms = latencyMs): Promise<T> => wait(ms).then(value);
  const state = () => store.read();

  const session = (): Session | null => {
    const s = state();
    if (!s.signedIn) return null;
    return {
      user: { id: 'user-anna', email: s.profile.email, name: s.profile.name },
      hasAccess: hasAccess(s.subscription),
    };
  };

  const requireSession = (): Session => {
    const current = session();
    if (!current) throw new Error('Not signed in');
    return current;
  };

  const findDream = (id: string): Dream => {
    const dream = state().dreams.find((d) => d.id === id);
    if (!dream) throw new NotFoundError('Dream');
    return dream;
  };

  return {
    auth: {
      session: () => net(session, latencyMs / 2),
      requestMagicLink: (email, mode) =>
        net(() => {
          store.write((s) => ({ ...s, pendingSignIn: { email, mode } }));
        }, latencyMs * 3),
      googleUrl: (mode) => `/auth/callback?provider=google&mode=${mode}`,
      completeSignIn: (params) =>
        net(() => {
          const s = state();
          const mode = params.get('mode') ?? s.pendingSignIn?.mode ?? 'signup';
          const email = s.pendingSignIn?.email ?? s.profile.email;
          if (!s.pendingSignIn && params.get('provider') !== 'google') {
            throw new Error('This sign-in link has expired');
          }
          // A returning customer (sign-in) already has a subscription; a new account does not.
          store.write((prev) => ({
            ...prev,
            signedIn: true,
            pendingSignIn: null,
            profile: { ...prev.profile, email },
            subscription:
              mode === 'signin' && !hasAccess(prev.subscription)
                ? subscribed('YEARLY', now())
                : prev.subscription,
          }));
          return requireSession();
        }, latencyMs * 3),
      signOut: () =>
        net(() => {
          store.write((s) => ({ ...s, signedIn: false }));
        }),
    },

    profile: {
      get: () => net(() => (requireSession(), state().profile)),
      update: (patch) =>
        net(() => {
          requireSession();
          const valid = ProfilePatchSchema.parse(patch);
          return store.write((s) => ({ ...s, profile: { ...s.profile, ...valid } })).profile;
        }),
      deleteAccount: () =>
        net(() => {
          store.reset(freshState(now()));
        }, latencyMs * 3),
    },

    dreams: {
      list: () =>
        net(() => {
          requireSession();
          return [...state().dreams]
            .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
            .map(toSummary);
        }),
      get: (id) => net(() => (requireSession(), findDream(id))),
      updateNotes: (id, notes) =>
        net(() => {
          findDream(id);
          store.write((s) => ({
            ...s,
            dreams: s.dreams.map((d) => (d.id === id ? { ...d, notes } : d)),
          }));
        }),
      createDraft: (input) =>
        net(() => {
          requireSession();
          const draft = DraftInputSchema.parse(input);
          const createdAt = now();
          const id = `dream-${createdAt.getTime().toString(36)}`;
          const dream: Dream = {
            id,
            title: titleFromTranscript(draft.transcript),
            createdAt: createdAt.toISOString(),
            emotions: draft.details?.emotions ?? [],
            imageUrl: null,
            symbolKeys: HOUSE_INTERPRETATION.symbols.map((s) => s.key),
            status: 'ANALYZING',
            transcript: draft.transcript,
            recurrence: draft.details?.recurrence ?? null,
            someoneSpecific: draft.details?.someoneSpecific ?? null,
            interpretation: null,
            notes: '',
          };
          store.write((s) => ({
            ...s,
            dreams: [dream, ...s.dreams],
            analyses: { ...s.analyses, [id]: createdAt.getTime() },
          }));
          return { draftId: id };
        }),
      analysisStatus: (draftId) =>
        net(() => {
          const startedAt = state().analyses[draftId];
          const dream = findDream(draftId);
          if (startedAt === undefined || dream.status === 'READY') {
            return { step: ANALYSIS_STEP_COUNT, status: 'READY' as const, dreamId: dream.id };
          }
          const step = Math.min(
            ANALYSIS_STEP_COUNT,
            Math.floor((now().getTime() - startedAt) / stepMs),
          );
          if (step < ANALYSIS_STEP_COUNT)
            return { step, status: 'ANALYZING' as const, dreamId: null };
          // Done: the interpretation lands, and the "generated" image with it.
          const image = (state().dreams.length % 4) + 1;
          store.write((s) => ({
            ...s,
            dreams: s.dreams.map((d) =>
              d.id === draftId
                ? {
                    ...d,
                    status: 'READY',
                    interpretation: HOUSE_INTERPRETATION,
                    imageUrl: `/images/dream-${image}.webp`,
                  }
                : d,
            ),
          }));
          return { step, status: 'READY' as const, dreamId: draftId };
        }, latencyMs / 2),
    },

    recordings: {
      upload: (blob) =>
        net(
          () => ({
            recordingId: `rec-${Date.now().toString(36)}-${blob.size}`,
            // The real API transcribes the audio; the mock has no speech-to-text, so the
            // screen keeps what it recognised live (or its demo text).
            transcript: '',
          }),
          latencyMs * 3,
        ),
    },

    library: {
      symbols: (query, category) => net(() => searchSymbols(LIBRARY_SYMBOLS, query, category)),
      symbol: (id) =>
        net(() => {
          const symbol = LIBRARY_SYMBOLS.find((s) => s.id === id);
          if (!symbol) throw new NotFoundError('Symbol');
          return symbol;
        }),
    },

    billing: {
      plans: () => net(() => [PLANS.YEARLY, PLANS.WEEKLY]),
      startCheckout: (plan) =>
        net(() => {
          requireSession();
          // Stripe would activate the subscription by webhook after payment.
          store.write((s) => ({ ...s, subscription: subscribed(plan, now()) }));
          return { url: `/checkout/success?plan=${plan}` };
        }, 800),
      portalUrl: () => net(() => ({ url: '/settings' })),
      subscription: () => net(() => (requireSession(), state().subscription)),
    },

    insights: {
      week: () => net(() => computeWeekStrip(readyDreams(), now())),
      morningInsight: () => net(() => computeMorningInsight(readyDreams(), now())),
      month: () => net(() => computeMonthSummary(readyDreams(), now())),
    },
  };

  function readyDreams() {
    return state().dreams.filter((d) => d.status === 'READY');
  }
}

/** Applies the `?mock=` dev switch before the app starts. */
export function applyMockSwitch(search: string, store: MockStore, now: Date = new Date()): void {
  const flag = new URLSearchParams(search).get('mock');
  if (flag === 'reset') store.reset(freshState(now));
  if (flag === 'subscribed') {
    store.reset({ ...freshState(now), signedIn: true, subscription: subscribed('YEARLY', now) });
  }
}
