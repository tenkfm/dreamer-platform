import type {
  AnalysisStatus,
  DraftInput,
  Dream,
  DreamSummary,
  Insight,
  LibraryCategory,
  MonthSummary,
  Plan,
  PlanId,
  Profile,
  ProfilePatch,
  RecordingUpload,
  Redirect,
  Session,
  Subscription,
  SymbolDetail,
  SymbolTile,
  WeekStrip,
} from '@dreamer/shared/web';

/*
  Gateway interfaces (docs/04): the only way the app reaches data. Two
  implementations - `mock` (in-browser, seeded with the design content) and
  `http` (the NestJS API) - and `VITE_DATA_SOURCE` picks one at startup. Both
  must satisfy these types, so the web typecheck fails the moment they drift.
*/

export type AuthMode = 'signup' | 'signin';

export interface AuthGateway {
  /** The signed-in session, or null. */
  session(): Promise<Session | null>;
  requestMagicLink(email: string, mode: AuthMode): Promise<void>;
  /** Where "Continue with Google" sends the browser. */
  googleUrl(mode: AuthMode): string;
  /**
   * Finishes a sign-in on /auth/callback. With http the API has already set the
   * cookie before redirecting here, so this just reads the session back.
   */
  completeSignIn(params: URLSearchParams): Promise<Session>;
  signOut(): Promise<void>;
}

export interface ProfileGateway {
  get(): Promise<Profile>;
  update(patch: ProfilePatch): Promise<Profile>;
  /** Deletes the account and every dream, then ends the session. */
  deleteAccount(): Promise<void>;
}

export interface DreamsGateway {
  /** Newest first. */
  list(): Promise<DreamSummary[]>;
  get(id: string): Promise<Dream>;
  updateNotes(id: string, notes: string): Promise<void>;
  /** Starts the interpretation; poll `analysisStatus` with the returned id. */
  createDraft(input: DraftInput): Promise<{ draftId: string }>;
  analysisStatus(draftId: string): Promise<AnalysisStatus>;
}

export interface RecordingsGateway {
  upload(blob: Blob, mimeType: string): Promise<RecordingUpload>;
}

export interface LibraryGateway {
  symbols(query?: string, category?: LibraryCategory): Promise<SymbolTile[]>;
  symbol(id: string): Promise<SymbolDetail>;
}

export interface BillingGateway {
  plans(): Promise<Plan[]>;
  /** Stripe Checkout URL (mock: a same-app path). */
  startCheckout(plan: PlanId): Promise<Redirect>;
  /** Stripe Customer Portal URL, for "Subscription" in Settings. */
  portalUrl(): Promise<Redirect>;
  subscription(): Promise<Subscription>;
}

export interface InsightsGateway {
  week(): Promise<WeekStrip>;
  morningInsight(): Promise<Insight | null>;
  month(): Promise<MonthSummary>;
}

export interface Gateways {
  auth: AuthGateway;
  profile: ProfileGateway;
  dreams: DreamsGateway;
  recordings: RecordingsGateway;
  library: LibraryGateway;
  billing: BillingGateway;
  insights: InsightsGateway;
}

/** Thrown by a gateway when the thing asked for does not exist (both transports). */
export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`);
    this.name = 'NotFoundError';
  }
}
