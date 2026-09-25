import {
  PLANS,
  type Dream,
  type PlanId,
  type Profile,
  type Subscription,
} from '@dreamer/shared/web';
import { readJson, removeKey, writeJson } from '@/shared/lib/storage';
import { SEED_PROFILE, seedDreams } from './seed';

/**
 * State of the in-browser backend. Persisted to localStorage so a reload keeps
 * the session and the journal (docs/06 M2), exactly like cookies and a database would.
 */
export interface MockState {
  signedIn: boolean;
  pendingSignIn: { email: string; mode: 'signup' | 'signin' } | null;
  profile: Profile;
  subscription: Subscription;
  dreams: Dream[];
  /** Draft id -> when its analysis started (ms). The draft id is the dream id. */
  analyses: Record<string, number>;
}

export const MOCK_STORAGE_KEY = 'dreamer.mock.v1';

const NO_SUBSCRIPTION: Subscription = {
  plan: null,
  status: 'NONE',
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
};

export function freshState(now: Date = new Date()): MockState {
  return {
    signedIn: false,
    pendingSignIn: null,
    profile: { ...SEED_PROFILE },
    subscription: NO_SUBSCRIPTION,
    dreams: seedDreams(now),
    analyses: {},
  };
}

/** What Stripe reports right after a checkout: trialing on yearly, active on weekly. */
export function subscribed(plan: PlanId, now: Date = new Date()): Subscription {
  const { trialDays, interval } = PLANS[plan];
  const days = trialDays || (interval === 'week' ? 7 : 365);
  return {
    plan,
    status: trialDays ? 'TRIALING' : 'ACTIVE',
    currentPeriodEnd: new Date(now.getTime() + days * 86_400_000).toISOString(),
    cancelAtPeriodEnd: false,
  };
}

export class MockStore {
  private state: MockState;

  constructor(
    private readonly persist: boolean,
    initial?: MockState,
  ) {
    this.state =
      initial ?? (persist ? readJson<MockState>(MOCK_STORAGE_KEY) : null) ?? freshState();
  }

  read(): MockState {
    return this.state;
  }

  write(update: (state: MockState) => MockState): MockState {
    this.state = update(this.state);
    if (this.persist) writeJson(MOCK_STORAGE_KEY, this.state);
    return this.state;
  }

  reset(next: MockState = freshState()): void {
    this.state = next;
    if (this.persist) {
      removeKey(MOCK_STORAGE_KEY);
      writeJson(MOCK_STORAGE_KEY, next);
    }
  }
}
