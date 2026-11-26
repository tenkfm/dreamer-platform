import {
  ApiErrorBodySchema,
  RateLimitDetailsSchema,
  AttestChallengeSchema,
  RegisterAttestKeySchema,
  DataExportSchema,
  RevenueCatWebhookResultSchema,
  RevenueCatWebhookSchema,
  KieCallbackSchema,
  KieCallbackResultSchema,
  ApiErrorCodeSchema,
  DreamStatusSchema,
  EmotionSchema,
  GlyphSchema,
  GoalSchema,
  LensSchema,
  LibraryCategorySchema,
  MediaStatusSchema,
  PlanIdSchema,
  RecurrenceSchema,
  StoreSchema,
  SubscriptionStatusSchema,
  AppleSignInSchema,
  GoogleSignInSchema,
  AudioQuerySchema,
  AuthTokensSchema,
  CreateDreamSchema,
  DreamAudioSchema,
  DreamDetailSchema,
  DreamListQuerySchema,
  DreamListSchema,
  DreamStatusResponseSchema,
  EmailSentSchema,
  EmailSignInRequestSchema,
  EmailSignInVerifySchema,
  HealthSchema,
  LibraryQuerySchema,
  LibrarySymbolListSchema,
  LibrarySymbolSchema,
  LogoutRequestSchema,
  MonthInsightSchema,
  DreamProfileSchema,
  MonthQuerySchema,
  MorningInsightSchema,
  HomeCardsSchema,
  VoiceListSchema,
  ProfileSchema,
  RecordingUploadRequestSchema,
  RecordingUploadSchema,
  RefreshRequestSchema,
  RegisterDeviceSchema,
  ShareCardSchema,
  SubscriptionSchema,
  TranscriptSchema,
  UnregisterDeviceSchema,
  UpdateDreamSchema,
  AnswerDreamSchema,
  UpdateProfileSchema,
  WeekInsightSchema,
  WebConfigSchema,
  WebEventRequestSchema,
  WebInterpretationSchema,
  WebInterpretRequestSchema,
  WebLeadRequestSchema,
  WebLeadSchema,
  WebShareRequestSchema,
  WebShareSchema,
  type ApiErrorCode,
} from '@dreamer/shared';
import { z } from 'zod';
import { examples } from './examples';

/*
  Every endpoint of the API, described once. openapi.yaml is generated from
  this list (scripts/openapi.ts), the contract test checks the committed file
  against it, and the route test checks it against the controllers Nest
  actually mounts - so the three cannot drift apart.
*/

export type Method = 'get' | 'post' | 'patch' | 'delete';

/**
 * - bearer: `Authorization: Bearer <access>`
 * - public: no credentials
 * - revenuecat: the webhook's shared Authorization header
 * - kie: the callback secret
 */
export type AuthKind = 'bearer' | 'public' | 'revenuecat' | 'kie' | 'webProxy';

export interface ResponseSpec {
  description: string;
  /** Registered component name (see SCHEMAS) - omitted for empty bodies. */
  schema?: keyof typeof SCHEMAS;
  example?: unknown;
  /** Non-JSON bodies (the event stream). */
  contentType?: string;
}

export interface Endpoint {
  method: Method;
  /** OpenAPI path, `{id}` style. */
  path: string;
  operationId: string;
  tag: string;
  summary: string;
  description?: string;
  auth: AuthKind;
  /** Requires the Apple App Attest assertion header (BE-10.3). */
  attested?: boolean;
  params?: z.ZodObject;
  query?: z.ZodObject;
  body?: keyof typeof SCHEMAS;
  bodyExample?: unknown;
  responses: Record<number, ResponseSpec>;
  /** Error codes this endpoint may answer with, besides the ones every endpoint can. */
  errors?: ApiErrorCode[];
}

/**
 * Closed vocabularies as components of their own, so a client generator emits
 * real enums (Swift `enum Lens: String`) instead of repeating string lists.
 */
export const ENUM_SCHEMAS = {
  Lens: LensSchema,
  Emotion: EmotionSchema,
  Recurrence: RecurrenceSchema,
  Goal: GoalSchema,
  DreamStatus: DreamStatusSchema,
  MediaStatus: MediaStatusSchema,
  Glyph: GlyphSchema,
  LibraryCategory: LibraryCategorySchema,
  SubscriptionStatus: SubscriptionStatusSchema,
  PlanId: PlanIdSchema,
  Store: StoreSchema,
  ApiErrorCode: ApiErrorCodeSchema,
} as const;

/** Named components of the spec: `#/components/schemas/<name>`. */
export const SCHEMAS = {
  Health: HealthSchema,
  ApiError: ApiErrorBodySchema,
  RateLimitDetails: RateLimitDetailsSchema,
  AttestChallenge: AttestChallengeSchema,
  RegisterAttestKey: RegisterAttestKeySchema,
  DataExport: DataExportSchema,
  RevenueCatWebhook: RevenueCatWebhookSchema,
  RevenueCatWebhookResult: RevenueCatWebhookResultSchema,
  KieCallback: KieCallbackSchema,
  KieCallbackResult: KieCallbackResultSchema,
  AppleSignIn: AppleSignInSchema,
  GoogleSignIn: GoogleSignInSchema,
  EmailSignInRequest: EmailSignInRequestSchema,
  EmailSignInVerify: EmailSignInVerifySchema,
  EmailSent: EmailSentSchema,
  RefreshRequest: RefreshRequestSchema,
  LogoutRequest: LogoutRequestSchema,
  AuthTokens: AuthTokensSchema,
  Profile: ProfileSchema,
  UpdateProfile: UpdateProfileSchema,
  CreateDream: CreateDreamSchema,
  DreamDetail: DreamDetailSchema,
  DreamList: DreamListSchema,
  UpdateDream: UpdateDreamSchema,
  AnswerDream: AnswerDreamSchema,
  DreamStatusResponse: DreamStatusResponseSchema,
  DreamAudio: DreamAudioSchema,
  ShareCard: ShareCardSchema,
  WeekInsight: WeekInsightSchema,
  MorningInsight: MorningInsightSchema,
  HomeCards: HomeCardsSchema,
  VoiceList: VoiceListSchema,
  MonthInsight: MonthInsightSchema,
  DreamProfile: DreamProfileSchema,
  LibrarySymbol: LibrarySymbolSchema,
  LibrarySymbolList: LibrarySymbolListSchema,
  Subscription: SubscriptionSchema,
  RegisterDevice: RegisterDeviceSchema,
  UnregisterDevice: UnregisterDeviceSchema,
  RecordingUploadRequest: RecordingUploadRequestSchema,
  RecordingUpload: RecordingUploadSchema,
  Transcript: TranscriptSchema,
  WebConfig: WebConfigSchema,
  WebInterpretRequest: WebInterpretRequestSchema,
  WebInterpretation: WebInterpretationSchema,
  WebShareRequest: WebShareRequestSchema,
  WebShare: WebShareSchema,
  WebLeadRequest: WebLeadRequestSchema,
  WebLead: WebLeadSchema,
  WebEventRequest: WebEventRequestSchema,
} as const;

/** Schemas that are request bodies (converted with input semantics: defaults optional). */
export const REQUEST_SCHEMAS = new Set<keyof typeof SCHEMAS>([
  'AppleSignIn',
  'GoogleSignIn',
  'EmailSignInRequest',
  'EmailSignInVerify',
  'RefreshRequest',
  'LogoutRequest',
  'UpdateProfile',
  'CreateDream',
  'UpdateDream',
  'AnswerDream',
  'RegisterDevice',
  'UnregisterDevice',
  'RecordingUploadRequest',
  'RevenueCatWebhook',
  'RegisterAttestKey',
  'KieCallback',
  'WebInterpretRequest',
  'WebShareRequest',
  'WebLeadRequest',
  'WebEventRequest',
]);

const IdParams = z.object({ id: z.uuid() });
const ok = (schema: keyof typeof SCHEMAS, example: unknown, description = 'OK'): ResponseSpec => ({
  description,
  schema,
  example,
});
const noContent: ResponseSpec = { description: 'Done, no body' };

export const ENDPOINTS: Endpoint[] = [
  // ---------- Health ----------
  {
    method: 'get',
    path: '/health',
    operationId: 'health',
    tag: 'System',
    summary: 'Status of the API, the database and Redis',
    auth: 'public',
    responses: {
      200: ok('Health', examples.health, 'Everything is up'),
      503: ok(
        'Health',
        { ...examples.health, status: 'degraded', services: { database: 'down', redis: 'up' } },
        'A dependency is down',
      ),
    },
  },

  // ---------- Auth ----------
  {
    method: 'post',
    path: '/v1/auth/apple',
    operationId: 'signInWithApple',
    tag: 'Auth',
    summary: 'Sign in (or sign up) with Apple',
    description:
      'Verifies the identity token against Apple (JWKS), links or creates the account and returns tokens.',
    auth: 'public',
    body: 'AppleSignIn',
    responses: { 200: ok('AuthTokens', examples.authTokens) },
    errors: ['AUTH_INVALID_TOKEN', 'RATE_LIMITED'],
  },
  {
    method: 'post',
    path: '/v1/auth/google',
    operationId: 'signInWithGoogle',
    tag: 'Auth',
    summary: 'Sign in (or sign up) with Google',
    description:
      'Verifies the ID token from Google Sign-In against Google (JWKS; audience = our OAuth client ids), links an account with the same verified email or creates one, and returns tokens. PROVIDER_UNAVAILABLE while Google sign-in is not configured.',
    auth: 'public',
    body: 'GoogleSignIn',
    responses: { 200: ok('AuthTokens', examples.authTokens) },
    errors: ['AUTH_INVALID_TOKEN', 'PROVIDER_UNAVAILABLE', 'RATE_LIMITED'],
  },
  {
    method: 'post',
    path: '/v1/auth/email/request',
    operationId: 'requestEmailLink',
    tag: 'Auth',
    summary: 'Email a single-use sign-in link',
    description:
      'Always answers the same, whether or not the address has an account. The link opens the app (universal link).',
    auth: 'public',
    body: 'EmailSignInRequest',
    bodyExample: { email: 'anna@example.com' },
    responses: { 202: ok('EmailSent', { sent: true }, 'Accepted') },
    errors: ['RATE_LIMITED'],
  },
  {
    method: 'post',
    path: '/v1/auth/email/verify',
    operationId: 'verifyEmailLink',
    tag: 'Auth',
    summary: 'Sign in with the token from the email link',
    auth: 'public',
    body: 'EmailSignInVerify',
    responses: { 200: ok('AuthTokens', examples.authTokens) },
    errors: ['AUTH_LINK_EXPIRED', 'RATE_LIMITED'],
  },
  {
    method: 'post',
    path: '/v1/auth/refresh',
    operationId: 'refreshTokens',
    tag: 'Auth',
    summary: 'Rotate the tokens',
    description:
      'The refresh token is single-use: the response carries a new pair; store it at once. It lives 365 days from its last use. An old one sent again within 60 seconds (a lost answer, two refreshes at once) gets a fresh pair; later, it revokes the session. Only a 401 means signing in again - keep the tokens on network errors and 5xx.',
    auth: 'public',
    body: 'RefreshRequest',
    responses: {
      200: ok('AuthTokens', {
        ...examples.authTokens,
        user: { ...examples.authTokens.user, isNew: false },
      }),
    },
    errors: ['AUTH_INVALID_TOKEN'],
  },
  {
    method: 'post',
    path: '/v1/auth/logout',
    operationId: 'logout',
    tag: 'Auth',
    summary: 'Sign out this device',
    description:
      'Revokes the given refresh token and its descendants. Without a refreshToken, every device is signed out.',
    auth: 'bearer',
    body: 'LogoutRequest',
    responses: { 204: noContent },
  },

  // ---------- Profile ----------
  {
    method: 'get',
    path: '/v1/me',
    operationId: 'getProfile',
    tag: 'Profile',
    summary: 'The signed-in profile',
    auth: 'bearer',
    responses: { 200: ok('Profile', examples.profile) },
  },
  {
    method: 'patch',
    path: '/v1/me',
    operationId: 'updateProfile',
    tag: 'Profile',
    summary: 'Update the profile (quiz answers, lens, reminder, time zone, voice)',
    auth: 'bearer',
    body: 'UpdateProfile',
    bodyExample: { goal: 'understand', preferredLens: 'psychology', timezone: 'America/New_York' },
    responses: { 200: ok('Profile', examples.profile) },
  },
  {
    method: 'get',
    path: '/v1/voices',
    operationId: 'listVoices',
    tag: 'Profile',
    summary: 'Settings -> Voice: the voices to pick, each with a preview',
    description:
      'Filter by `gender` on the device. Save the pick with PATCH /v1/me { voice }: new voice-overs (and their videos) use it, a dream already voiced keeps its voice.',
    auth: 'bearer',
    responses: { 200: ok('VoiceList', examples.voices) },
  },
  {
    method: 'delete',
    path: '/v1/me',
    operationId: 'deleteAccount',
    tag: 'Profile',
    summary: 'Delete the account and every dream',
    description:
      'Irreversible. Removes all data and files, revokes the Apple grant, deletes the RevenueCat and PostHog records. The App Store subscription itself is cancelled by the user in iOS settings.',
    auth: 'bearer',
    responses: { 204: noContent },
  },
  {
    method: 'get',
    path: '/v1/me/export',
    operationId: 'exportData',
    tag: 'Profile',
    summary: 'Export all personal data (GDPR)',
    description:
      'One JSON file (Content-Disposition: attachment): account, profile, subscription, devices, every dream with its text, notes and interpretation, links to its image and voice-overs (valid 1 hour), and AI usage counts. At most 3 an hour.',
    auth: 'bearer',
    responses: { 200: ok('DataExport', examples.dataExport, 'The export') },
    errors: ['RATE_LIMITED'],
  },

  // ---------- Dreams ----------
  {
    method: 'post',
    path: '/v1/dreams',
    operationId: 'createDream',
    tag: 'Dreams',
    summary: 'Tell a dream - starts the interpretation',
    description:
      'Idempotent by `clientId`: a retried request returns the dream already created (200) instead of creating another (201). Follow progress with /events or /status. Needs premium, or a free interpretation left (paywall variant `oneFree`): otherwise 402 PREMIUM_REQUIRED with `{ paywallVariant, freeInterpretationsLeft: 0 }`. At most `AI_LIMIT_INTERPRETATIONS_PER_DAY` new dreams per local day (default 10): over it, 429 RATE_LIMITED with `RateLimitDetails` (limit, max, resetAt); a replay never counts. `dialogue: true` (BE-17): the app can answer questions before the reading - the dream may stop at `awaiting_answers` with up to 3 questions (event `questions`, /status `questions`), at most twice; without it the dream is read in one go.',
    auth: 'bearer',
    attested: true,
    body: 'CreateDream',
    bodyExample: {
      clientId: examples.dream.clientId,
      text: examples.dream.text,
      details: {
        emotions: ['anxiety', 'confusion'],
        recurrence: 'sometimes',
        someoneSpecific: true,
      },
      dialogue: true,
    },
    responses: {
      201: ok(
        'DreamDetail',
        {
          ...examples.dream,
          status: 'analyzing',
          analysisStep: 0,
          title: null,
          interpretation: null,
          image: null,
          audio: { psychology: null, spiritual: null, dreamBook: null },
        },
        'Created, interpretation queued',
      ),
      200: ok('DreamDetail', examples.dream, 'Already created with this clientId'),
    },
    errors: ['PREMIUM_REQUIRED', 'LIMIT_REACHED', 'ATTESTATION_REQUIRED', 'RATE_LIMITED'],
  },
  {
    method: 'get',
    path: '/v1/dreams',
    operationId: 'listDreams',
    tag: 'Dreams',
    summary: 'The journal, newest first',
    description:
      'Pages of `limit` (default 20), newest first; pass `nextCursor` back as `cursor` (null on the last page). New dreams never shift the pages being read. `emotion` keeps dreams with that emotion; `q` searches titles, symbols, the text and the interpretation, every word as a prefix ("stai" finds stairs), and fills `snippet` with the matched words in `**`. Group rows by `weekOf` (Monday, user time zone).',
    auth: 'bearer',
    query: DreamListQuerySchema,
    responses: { 200: ok('DreamList', examples.dreamList) },
  },
  {
    method: 'get',
    path: '/v1/dreams/{id}',
    operationId: 'getDream',
    tag: 'Dreams',
    summary: 'A dream with its interpretation, image and audio',
    auth: 'bearer',
    params: IdParams,
    responses: { 200: ok('DreamDetail', examples.dream) },
    errors: ['NOT_FOUND'],
  },
  {
    method: 'patch',
    path: '/v1/dreams/{id}',
    operationId: 'updateDream',
    tag: 'Dreams',
    summary: 'Save notes ("Your thoughts") or a title of the user’s own',
    description:
      'Any subset of `notes` (up to 4000 characters, saved as the user types) and `title` (1-80). Answers the whole dream. Another user’s dream is 404.',
    auth: 'bearer',
    params: IdParams,
    body: 'UpdateDream',
    bodyExample: { notes: 'Work stress, for sure.' },
    responses: { 200: ok('DreamDetail', { ...examples.dream, notes: 'Work stress, for sure.' }) },
    errors: ['NOT_FOUND'],
  },
  {
    method: 'delete',
    path: '/v1/dreams/{id}',
    operationId: 'deleteDream',
    tag: 'Dreams',
    summary: 'Delete a dream and its files',
    description:
      'Irreversible: the dream, its interpretation, image and voice-overs go at once; their files follow within a minute (cleanup queue).',
    auth: 'bearer',
    params: IdParams,
    responses: { 204: noContent },
    errors: ['NOT_FOUND'],
  },
  {
    method: 'get',
    path: '/v1/dreams/{id}/events',
    operationId: 'dreamEvents',
    tag: 'Dreams',
    summary: 'Live progress of the interpretation (Server-Sent Events)',
    description:
      'The first event is a snapshot of the current state (`step`, or at once `ready`/`error`/`questions` for a dream that is finished or waiting), so reconnecting never loses anything. Then: `step` {analysisStep}, `text` {lens, delta} (main lens as it is written; `reset: true` means drop what was shown - the provider restarted), `questions` {round, questions} (only for a dream created with `dialogue: true`: show them, POST /answers, then open the stream again), `ready` {dream}, `error` {code, message}. Comment lines (`: keep-alive`) every 15 s. The stream ends after `ready`/`error`/`questions` or after 120 s; if it drops or ends early, poll /status every 2 s.',
    auth: 'bearer',
    params: IdParams,
    responses: {
      200: {
        description: 'text/event-stream of DreamEvent',
        contentType: 'text/event-stream',
        example: 'event: step\ndata: {"type":"step","analysisStep":1}\n\n',
      },
    },
    errors: ['NOT_FOUND'],
  },
  {
    method: 'get',
    path: '/v1/dreams/{id}/status',
    operationId: 'dreamStatus',
    tag: 'Dreams',
    summary: 'Interpretation progress (polling fallback)',
    auth: 'bearer',
    params: IdParams,
    responses: { 200: ok('DreamStatusResponse', examples.statusAwaitingAnswers) },
    errors: ['NOT_FOUND'],
  },
  {
    method: 'post',
    path: '/v1/dreams/{id}/answers',
    operationId: 'answerDream',
    tag: 'Dreams',
    summary: 'Answer the questions asked before the reading',
    description:
      'For a dream in `awaiting_answers` (created with `dialogue: true`): one entry per question of the round, `answer` one of its options or the person’s own words, `null` for Skip - "Skip all" is every answer null. The reading goes on (202, status `analyzing`); open /events again. Up to two rounds. Answers to a round that is no longer waiting change nothing and return the current status, so a retried POST is safe.',
    auth: 'bearer',
    params: IdParams,
    body: 'AnswerDream',
    bodyExample: examples.answers,
    responses: {
      202: ok('DreamStatusResponse', examples.dreamStatus, 'The reading goes on'),
    },
    errors: ['NOT_FOUND'],
  },
  {
    method: 'post',
    path: '/v1/dreams/{id}/retry',
    operationId: 'retryDream',
    tag: 'Dreams',
    summary: 'Try the interpretation again after a failure',
    auth: 'bearer',
    attested: true,
    params: IdParams,
    responses: {
      202: ok('DreamStatusResponse', { ...examples.dreamStatus, analysisStep: 0 }, 'Queued again'),
    },
    errors: ['NOT_FOUND', 'CONFLICT', 'LIMIT_REACHED'],
  },
  {
    method: 'post',
    path: '/v1/dreams/{id}/image/regenerate',
    operationId: 'regenerateImage',
    tag: 'Dreams',
    summary: 'Generate the dream image again (daily limit)',
    description:
      'Premium. At most `AI_LIMIT_IMAGE_REGEN_PER_DAY` a day (429 RATE_LIMITED with `RateLimitDetails`). Answers the dream with the new version pending; the previous image stays shown until it is ready. 409 CONFLICT while the interpretation or another image is not finished, or for a dream without an image (safety).',
    auth: 'bearer',
    attested: true,
    params: IdParams,
    responses: {
      202: ok(
        'DreamDetail',
        { ...examples.dream, image: { ...examples.dream.image, status: 'pending', version: 2 } },
        'Queued',
      ),
    },
    errors: ['NOT_FOUND', 'CONFLICT', 'PREMIUM_REQUIRED'],
  },
  {
    method: 'get',
    path: '/v1/dreams/{id}/share-card',
    operationId: 'shareCard',
    tag: 'Dreams',
    summary: 'The 9:16 share card image',
    description:
      '1080x1920 PNG for Stories. 202 (empty body, `Retry-After: 1`) while it is rendered or the first image is still coming - ask again. Cached: asking again is free; a new title or image makes a new card. 409 CONFLICT for an unfinished or safety-flagged dream.',
    auth: 'bearer',
    params: IdParams,
    responses: {
      200: ok('ShareCard', examples.shareCard),
      202: { description: 'Being rendered - retry in a moment' },
    },
    errors: ['NOT_FOUND', 'CONFLICT'],
  },
  {
    method: 'get',
    path: '/v1/dreams/{id}/audio',
    operationId: 'getDreamAudio',
    tag: 'Audio',
    summary: 'Voice-over of a lens',
    description:
      'Play `url` (MP3) and drive the progress bar with `wordTimings` / `durationSec`. The main lens is voiced ahead of time: `pending` means it is on its way - poll every second. An alternative lens nobody asked for is 404 (POST first). `failed`, or 503 TTS_UNAVAILABLE (voice-overs switched off or not configured): read the text with the system voice (AVSpeechSynthesizer) - not an error for the user.',
    auth: 'bearer',
    params: IdParams,
    query: AudioQuerySchema,
    responses: { 200: ok('DreamAudio', examples.audio) },
    errors: ['NOT_FOUND', 'TTS_UNAVAILABLE'],
  },
  {
    method: 'post',
    path: '/v1/dreams/{id}/audio',
    operationId: 'requestDreamAudio',
    tag: 'Audio',
    summary: 'Ask for the voice-over of an alternative lens',
    description:
      'Premium. 200 when the lens is already voiced (free, any number of times), 202 while it is being made - poll GET until `ready`. A new voice-over of an alternative lens counts against `AI_LIMIT_TTS_ALT_PER_DAY` (429 RATE_LIMITED with `RateLimitDetails`); the main lens never does. A `failed` lens is tried again. 409 CONFLICT for an unfinished or safety-flagged dream; 503 TTS_UNAVAILABLE -> use the system voice.',
    auth: 'bearer',
    attested: true,
    params: IdParams,
    query: AudioQuerySchema,
    responses: {
      202: ok(
        'DreamAudio',
        {
          ...examples.audio,
          lens: 'spiritual',
          status: 'pending',
          url: null,
          durationSec: null,
          wordTimings: [],
        },
        'Queued',
      ),
      200: ok('DreamAudio', examples.audio, 'Already available'),
    },
    errors: ['NOT_FOUND', 'CONFLICT', 'TTS_UNAVAILABLE', 'PREMIUM_REQUIRED'],
  },

  // ---------- Recordings (server-side STT fallback) ----------
  {
    method: 'post',
    path: '/v1/recordings/upload-url',
    operationId: 'recordingUploadUrl',
    tag: 'Recordings',
    summary: 'Presigned URL to upload the audio of a dream',
    description:
      'Only when on-device recognition gave no text. PUT the file to `uploadUrl` within 10 minutes with the same Content-Type and exactly `sizeBytes` bytes (the length is signed), then call transcribe.',
    auth: 'bearer',
    attested: true,
    body: 'RecordingUploadRequest',
    bodyExample: { contentType: 'audio/m4a', sizeBytes: 480000 },
    responses: { 201: ok('RecordingUpload', examples.recordingUpload) },
    errors: ['RATE_LIMITED'],
  },
  {
    method: 'post',
    path: '/v1/recordings/{id}/transcribe',
    operationId: 'transcribeRecording',
    tag: 'Recordings',
    summary: 'Transcribe an uploaded recording (the audio is deleted right after)',
    description:
      'Waits for the text (usually a few seconds, at most ~25). The audio is deleted as soon as it is heard, whatever the outcome - a second call is 404. PROVIDER_UNAVAILABLE: let the user type the dream. At most 20 a day per user (429).',
    auth: 'bearer',
    attested: true,
    params: IdParams,
    responses: { 200: ok('Transcript', examples.transcript) },
    errors: ['NOT_FOUND', 'PROVIDER_UNAVAILABLE'],
  },

  // ---------- Insights ----------
  {
    method: 'get',
    path: '/v1/insights/week',
    operationId: 'weekInsight',
    tag: 'Insights',
    summary: 'Home: the week strip',
    auth: 'bearer',
    responses: { 200: ok('WeekInsight', examples.week) },
  },
  {
    method: 'get',
    path: '/v1/insights/morning',
    operationId: 'morningInsight',
    tag: 'Insights',
    summary: 'Home: the morning insight (null when there is no pattern yet)',
    auth: 'bearer',
    responses: { 200: ok('MorningInsight', examples.morning) },
  },
  {
    method: 'get',
    path: '/v1/insights/cards',
    operationId: 'homeCards',
    tag: 'Insights',
    summary: 'Home: one or two cards, never none (pattern, dream recap, symbol, tip...)',
    auth: 'bearer',
    responses: { 200: ok('HomeCards', examples.homeCards) },
  },
  {
    method: 'get',
    path: '/v1/insights/month',
    operationId: 'monthInsight',
    tag: 'Insights',
    summary: 'Journal: the month summary',
    auth: 'bearer',
    query: MonthQuerySchema,
    responses: { 200: ok('MonthInsight', examples.month) },
  },
  {
    method: 'get',
    path: '/v1/insights/dream-profile',
    operationId: 'dreamProfile',
    tag: 'Insights',
    summary: 'The person’s dreams against the Hall/Van de Castle norms',
    description:
      'From the simplified Hall/Van de Castle counts of each read dream (with the research reading on, BE-17.7). `ready` is false and `indicators` empty until `minDreams` (10) coded dreams. `you` is null when the dreams had nothing to count it on. The norms are American college students of the 1940s-50s (`source.sample`): the app shows that next to the numbers, and they are a comparison, never a standard.',
    auth: 'bearer',
    responses: { 200: ok('DreamProfile', examples.dreamProfile) },
  },

  // ---------- Library ----------
  {
    method: 'get',
    path: '/v1/library/symbols',
    operationId: 'listLibrarySymbols',
    tag: 'Library',
    summary: 'Library: search and categories',
    description:
      'Most popular first (the Popular shelf opens on the design’s eight). `category` picks a shelf; `q` searches titles, meanings and synonyms ("staircase" finds Stairs) across all shelves - with `q` the category is ignored. Pages of `limit` with `nextCursor`.',
    auth: 'bearer',
    query: LibraryQuerySchema,
    responses: { 200: ok('LibrarySymbolList', examples.libraryList) },
  },
  {
    method: 'get',
    path: '/v1/library/symbols/{slug}',
    operationId: 'getLibrarySymbol',
    tag: 'Library',
    summary: 'A library symbol',
    auth: 'bearer',
    params: z.object({ slug: z.string().regex(/^[a-z0-9-]+$/) }),
    responses: { 200: ok('LibrarySymbol', examples.librarySymbol) },
    errors: ['NOT_FOUND'],
  },

  // ---------- Subscription ----------
  {
    method: 'get',
    path: '/v1/subscription',
    operationId: 'getSubscription',
    tag: 'Subscription',
    summary: 'Premium status (RevenueCat is the source of truth)',
    description:
      'Call it after a purchase and on launch. When the server has not had the webhook yet it asks RevenueCat itself (answer cached 60 s), so a fresh purchase unlocks at once. Premium-only endpoints answer 402 PREMIUM_REQUIRED otherwise.',
    auth: 'bearer',
    responses: { 200: ok('Subscription', examples.subscription) },
  },

  // ---------- Devices ----------
  {
    method: 'post',
    path: '/v1/devices',
    operationId: 'registerDevice',
    tag: 'Devices',
    summary: 'Register the APNs token of this device',
    description:
      'Call on every launch with notification permission (tokens rotate). A token belongs to one account: registering it moves it from whoever had it. `environment` is the APNs environment of the build (sandbox for Xcode/TestFlight debug, production for the App Store). Pushes carry `dreamId` and `type` (`interpretation_ready`, then `video_ready` when the dream video is made; older builds may still see `image_ready`) to open the dream; both use the collapse id `dream-<id>`.',
    auth: 'bearer',
    body: 'RegisterDevice',
    bodyExample: { token: 'a'.repeat(64), environment: 'production' },
    responses: { 204: noContent },
  },
  {
    method: 'delete',
    path: '/v1/devices',
    operationId: 'unregisterDevice',
    tag: 'Devices',
    summary: 'Stop sending push to this device',
    auth: 'bearer',
    body: 'UnregisterDevice',
    responses: { 204: noContent },
  },

  // ---------- App Attest ----------
  {
    method: 'post',
    path: '/v1/attest/challenge',
    operationId: 'attestChallenge',
    tag: 'Devices',
    summary: 'A one-time challenge to attest a new App Attest key',
    description:
      'Valid 5 minutes, for this user only. Then attestKey(keyId, SHA256(challenge)) and POST /v1/attest/keys.',
    auth: 'bearer',
    responses: {
      200: ok('AttestChallenge', {
        challenge: 'b3JhbmdlLWx1bmFyLXN0YWlycy1kcmVhbQ',
        expiresAt: '2026-09-25T09:05:00.000Z',
      }),
    },
  },
  {
    method: 'post',
    path: '/v1/attest/keys',
    operationId: 'registerAttestKey',
    tag: 'Devices',
    summary: 'Register an attested App Attest key',
    description:
      'Once per key (a reinstall makes a new one). The attestation is verified against Apple’s root; from then on the costly endpoints take assertions signed with this key.',
    auth: 'bearer',
    body: 'RegisterAttestKey',
    bodyExample: {
      keyId: 'tU7gR9d8x2Qm1w0yZcVbN3aL5sKpE6hJ4fGiOqRtYuI=',
      attestation: 'o2NmbXRvYXBwbGUtYXBwYXR0ZXN0...',
      challenge: 'b3JhbmdlLWx1bmFyLXN0YWlycy1kcmVhbQ',
    },
    responses: { 204: noContent },
    errors: ['ATTESTATION_REQUIRED'],
  },

  // ---------- Webhooks (servers, not the app) ----------
  {
    method: 'post',
    path: '/v1/webhooks/revenuecat',
    operationId: 'revenuecatWebhook',
    tag: 'Webhooks',
    summary: 'RevenueCat subscription events',
    description:
      'Authorized by the shared Authorization header configured in RevenueCat (REVENUECAT_WEBHOOK_AUTH). Idempotent by event id: a redelivery answers `duplicate` and changes nothing; an event older than the last applied one answers `stale`. Unknown types and users are journaled and answered 200, so RevenueCat does not retry them.',
    auth: 'revenuecat',
    body: 'RevenueCatWebhook',
    bodyExample: {
      api_version: '1.0',
      event: {
        id: 'CD489E0E-5D52-4E0D-9D2F-3B0E7F9A6C11',
        type: 'INITIAL_PURCHASE',
        app_user_id: '7d0f3c2a-5b1e-4c8d-9a6f-2e4b8c1d3f5a',
        original_app_user_id: '7d0f3c2a-5b1e-4c8d-9a6f-2e4b8c1d3f5a',
        product_id: 'dreamer.yearly',
        entitlement_ids: ['premium'],
        period_type: 'TRIAL',
        purchased_at_ms: 1_778_569_920_000,
        expiration_at_ms: 1_779_174_720_000,
        event_timestamp_ms: 1_778_569_921_000,
        store: 'APP_STORE',
        environment: 'SANDBOX',
      },
    },
    responses: {
      200: ok(
        'RevenueCatWebhookResult',
        { outcome: 'applied' },
        'Accepted (also duplicates, stale and ignored events)',
      ),
    },
    errors: ['AUTH_REQUIRED'],
  },
  {
    method: 'post',
    path: '/v1/webhooks/kie',
    operationId: 'kieCallback',
    tag: 'Webhooks',
    summary: 'kie.ai task callbacks (images, voice)',
    description:
      'Called by kie.ai when a task ends; the secret is in the query (added to KIE_CALLBACK_URL by the API). Only `data.taskId` is read - the result is fetched from kie.ai, never taken from the body. A repeated callback changes nothing; an unknown task answers `accepted: false`.',
    auth: 'kie',
    body: 'KieCallback',
    bodyExample: {
      code: 200,
      msg: 'Playground task completed successfully.',
      data: { taskId: 'e989621f54392584b05867f87b160672', state: 'success' },
    },
    responses: { 200: ok('KieCallbackResult', { accepted: true }, 'Accepted') },
    errors: ['AUTH_REQUIRED'],
  },

  // ---------- Web interpreter (dreamerapp.io, through the site's proxy) ----------
  {
    method: 'get',
    path: '/v1/web/config',
    operationId: 'webConfig',
    tag: 'Web',
    summary: 'Settings the web interpreter page needs',
    auth: 'webProxy',
    responses: { 200: ok('WebConfig', { turnstileSiteKey: '0x4AAAAAAA', dailyLimit: 3 }) },
  },
  {
    method: 'post',
    path: '/v1/web/interpret',
    operationId: 'webInterpret',
    tag: 'Web',
    summary: 'A free interpretation: one lens and three symbols',
    description:
      'For dreamerapp.io/dream-interpreter only. A few a day per browser (deviceId) and per IP (LIMIT_REACHED after that); a Cloudflare Turnstile token once the server has a Turnstile key (BOT_CHECK_FAILED). With `safetyFlag` the page shows support resources instead of a reading.',
    auth: 'webProxy',
    body: 'WebInterpretRequest',
    bodyExample: {
      text: 'I was climbing a staircase in my old school and the steps kept turning into water.',
      emotions: ['anxious'],
      deviceId: '0f8fad5b-d9cb-469f-a165-70867728950e',
      turnstileToken: '0.abc',
    },
    responses: {
      200: ok('WebInterpretation', {
        id: 'q3Xr9k2LmQs',
        title: 'The staircase that turned to water',
        lens: 'psychology',
        text: 'This dream sets you in a place where you were once measured and judged...',
        symbols: [
          { name: 'Old school', meaning: 'Being tested by old standards' },
          { name: 'Staircase', meaning: 'Effort toward a goal' },
          { name: 'Water', meaning: 'Feelings rising underneath' },
        ],
        safetyFlag: false,
        remainingToday: 2,
      }),
    },
    errors: ['LIMIT_REACHED', 'BOT_CHECK_FAILED', 'PROVIDER_UNAVAILABLE', 'RATE_LIMITED'],
  },
  {
    method: 'post',
    path: '/v1/web/interpretations/{id}/share',
    operationId: 'webShare',
    tag: 'Web',
    summary: 'The share link of a web interpretation',
    description:
      'Only the browser that asked for the interpretation can share it; a safety-flagged one cannot (CONFLICT). The page at the link (dreamerapp.io/d/{id}) shows the reading and the symbols - never the dream - and is noindex.',
    auth: 'webProxy',
    params: z.object({ id: z.string() }),
    body: 'WebShareRequest',
    bodyExample: { deviceId: '0f8fad5b-d9cb-469f-a165-70867728950e' },
    responses: { 200: ok('WebShare', { url: 'https://dreamerapp.io/d/q3Xr9k2LmQs' }) },
    errors: ['NOT_FOUND', 'CONFLICT'],
  },
  {
    method: 'post',
    path: '/v1/web/leads',
    operationId: 'webLead',
    tag: 'Web',
    summary: 'Leave an email: "Send to my phone" or the Android waitlist',
    description:
      'Emails the App Store link (send_to_phone) or a waitlist confirmation (android_waitlist) - once per address and purpose in ten minutes. Marketing emails only with `marketingConsent`.',
    auth: 'webProxy',
    body: 'WebLeadRequest',
    bodyExample: {
      email: 'anna@example.com',
      source: 'send_to_phone',
      marketingConsent: true,
      deviceId: '0f8fad5b-d9cb-469f-a165-70867728950e',
    },
    responses: { 200: ok('WebLead', { ok: true }) },
    errors: ['RATE_LIMITED'],
  },
  {
    method: 'post',
    path: '/v1/web/events',
    operationId: 'webEvent',
    tag: 'Web',
    summary: 'A funnel event of the web interpreter, sent on to analytics',
    auth: 'webProxy',
    body: 'WebEventRequest',
    bodyExample: {
      event: 'appstore_click',
      deviceId: '0f8fad5b-d9cb-469f-a165-70867728950e',
      platform: 'ios',
      cta: 'button',
    },
    responses: { 204: noContent },
  },
];
