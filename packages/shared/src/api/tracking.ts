import { z } from 'zod';
import { AI_DAILY_LIMITS, API_ERROR_CODES } from './errors';
import { EmotionSchema, GoalSchema, LensSchema } from './enums';
import { WebPlatformSchema } from './web-interpreter';
import {
  PaywallVariantSchema,
  PlanIdSchema,
  StoreSchema,
  SubscriptionStatusSchema,
} from './subscription';

/*
  Tracking plan (BE-09.5): every analytics event of the product, who sends it
  and where it goes. Three sources feed one funnel - the iOS app, this API and
  the integrations (RevenueCat, the MMP) - and the names must be identical
  everywhere or the Gate 1 funnel breaks. docs/tracking-plan.md is generated
  from this file (`pnpm contract`).

  The one rule: no personal content leaves in analytics. Dream texts, notes,
  titles, email addresses, names and tokens are never event properties - see
  FORBIDDEN_PROPERTY_KEYS, enforced by `analyticsProperties()`.
*/

export type EventOwner = 'client' | 'server' | 'revenuecat' | 'mmp';
export type EventDestination = 'posthog' | 'mmp' | 'meta' | 'tiktok';

export interface TrackedEvent<O extends EventOwner = EventOwner, P extends z.ZodType = z.ZodType> {
  owner: O;
  destinations: EventDestination[];
  description: string;
  properties: P;
}

const none = z.object({});
const method = z.enum(['apple', 'google', 'email']);
const onboardingStep = z.enum([
  'welcome',
  'record',
  'understand',
  'quizGoal',
  'quizLens',
  'paywall',
]);
const errorCode = z.enum(API_ERROR_CODES);
const provider = z.string().max(40);
const model = z.string().max(80);

/** Keeps the owner literal, so `ServerEventName` can pick the server's events out by type. */
const event = <O extends EventOwner, P extends z.ZodType>(
  owner: O,
  destinations: EventDestination[],
  description: string,
  properties: P,
): TrackedEvent<O, P> => ({ owner, destinations, description, properties });

export const TRACKING_PLAN = {
  // ---------- Acquisition and onboarding (app + MMP) ----------
  app_installed: event(
    'mmp',
    ['posthog', 'meta', 'tiktok'],
    'First open attributed by the MMP; campaign and creative become person properties (utm_*).',
    none,
  ),
  onboarding_step_viewed: event(
    'client',
    ['posthog'],
    'An onboarding screen was shown.',
    z.object({ step: onboardingStep }),
  ),
  quiz_answered: event(
    'client',
    ['posthog'],
    'A quiz question was answered.',
    z.discriminatedUnion('question', [
      z.object({ question: z.literal('goal'), answer: GoalSchema }),
      z.object({ question: z.literal('lens'), answer: LensSchema }),
    ]),
  ),
  paywall_viewed: event(
    'client',
    ['posthog', 'mmp'],
    'The paywall was shown.',
    z.object({
      placement: z.enum(['onboarding', 'settings', 'limit']),
      variant: z.string().max(40),
    }),
  ),
  plan_selected: event(
    'client',
    ['posthog'],
    'A plan card was selected on the paywall.',
    z.object({ plan: PlanIdSchema }),
  ),
  purchase_started: event(
    'client',
    ['posthog'],
    'The StoreKit purchase sheet was opened.',
    z.object({ plan: PlanIdSchema }),
  ),
  sign_in_started: event(
    'client',
    ['posthog'],
    'A sign-in method was chosen.',
    z.object({ method }),
  ),

  // ---------- Account (server) ----------
  user_signed_up: event(
    'server',
    ['posthog', 'mmp'],
    'An account was created (first sign-in); the paywall variant is assigned here.',
    z.object({ method, paywallVariant: PaywallVariantSchema }),
  ),
  user_signed_in: event(
    'server',
    ['posthog'],
    'An existing account signed in.',
    z.object({ method }),
  ),
  account_deleted: event(
    'server',
    ['posthog'],
    'The user deleted the account (sent before the person is erased).',
    none,
  ),

  // ---------- Core loop ----------
  record_started: event('client', ['posthog'], 'The record screen started listening.', none),
  record_finished: event(
    'client',
    ['posthog'],
    'The user finished telling a dream.',
    z.object({ seconds: z.number().min(0), input: z.enum(['voice', 'text']) }),
  ),
  details_submitted: event(
    'client',
    ['posthog'],
    'The details sheet was submitted or skipped.',
    z.object({ skipped: z.boolean(), emotionsCount: z.number().int().min(0).max(5) }),
  ),
  dream_created: event(
    'server',
    ['posthog'],
    'A dream was accepted and queued for interpretation.',
    z.object({
      hasDetails: z.boolean(),
      emotions: z.array(EmotionSchema),
      /** Length bucket, never the text. */
      textLength: z.enum(['short', 'medium', 'long']),
      viaStt: z.boolean(),
      /** Created without a subscription, on the free interpretation of the `oneFree` variant. */
      free: z.boolean(),
      paywallVariant: PaywallVariantSchema,
    }),
  ),
  interpretation_ready: event(
    'server',
    ['posthog'],
    'The interpretation was written.',
    z.object({
      latencyMs: z.number().int().min(0),
      provider,
      model,
      promptVersion: z.string().max(20),
      costUsd: z.number().min(0),
      usedFallback: z.boolean(),
      safetyFlag: z.boolean(),
      mainLens: LensSchema,
      /** Research reading (BE-17): sources cited and rounds of questions; absent without the knowledge base. */
      researchSources: z.number().int().min(0).optional(),
      questionRounds: z.number().int().min(0).optional(),
    }),
  ),
  dream_questions_asked: event(
    'server',
    ['posthog'],
    'The research reading asked the person questions before reading the dream (BE-17). Counts only - never the questions.',
    z.object({ round: z.number().int().min(1), questions: z.number().int().min(1).max(3) }),
  ),
  dream_questions_answered: event(
    'server',
    ['posthog'],
    'The person answered (or skipped) the questions of a round.',
    z.object({
      round: z.number().int().min(1),
      asked: z.number().int().min(1).max(3),
      answered: z.number().int().min(0).max(3),
    }),
  ),
  interpretation_failed: event(
    'server',
    ['posthog'],
    'The interpretation failed after its retries.',
    z.object({ errorCode, provider, attempts: z.number().int().min(1) }),
  ),
  image_ready: event(
    'server',
    ['posthog'],
    'The dream image was generated.',
    z.object({
      latencyMs: z.number().int().min(0),
      model,
      costUsd: z.number().min(0),
      regeneration: z.boolean(),
    }),
  ),
  image_failed: event(
    'server',
    ['posthog'],
    'The dream image failed.',
    z.object({ model, reason: z.string().max(60) }),
  ),
  audio_ready: event(
    'server',
    ['posthog'],
    'A lens voice-over was generated (ElevenLabs).',
    z.object({
      lens: LensSchema,
      latencyMs: z.number().int().min(0),
      costUsd: z.number().min(0),
    }),
  ),
  audio_failed: event(
    'server',
    ['posthog'],
    'A lens voice-over failed on both providers; the app reads it with the system voice.',
    z.object({ lens: LensSchema, reason: z.string().max(60) }),
  ),
  interpretation_viewed: event(
    'client',
    ['posthog'],
    'The interpretation screen was opened.',
    z.object({ lens: LensSchema }),
  ),
  lens_promoted: event(
    'client',
    ['posthog'],
    'An alternative lens was made the main one.',
    z.object({ from: LensSchema, to: LensSchema }),
  ),
  read_aloud_played: event(
    'client',
    ['posthog'],
    'Listen was tapped and playback started (fallback: the system voice read it).',
    z.object({ lens: LensSchema, fallback: z.boolean() }),
  ),
  read_aloud_completed: event(
    'client',
    ['posthog'],
    'Playback reached the end, or stopped: how much was listened to.',
    z.object({
      lens: LensSchema,
      fallback: z.boolean(),
      listenedPct: z.number().int().min(0).max(100),
    }),
  ),
  read_aloud_fallback: event(
    'client',
    ['posthog'],
    'The app switched to the system voice (AVSpeechSynthesizer).',
    z.object({
      lens: LensSchema,
      reason: z.enum(['tts_unavailable', 'audio_failed', 'timeout', 'network']),
    }),
  ),
  dream_shared: event(
    'client',
    ['posthog'],
    'The share card or image was shared or saved.',
    z.object({ target: z.enum(['share_sheet', 'photos']) }),
  ),

  // ---------- Retention ----------
  journal_opened: event('client', ['posthog'], 'The journal tab was opened.', none),
  library_symbol_opened: event(
    'client',
    ['posthog'],
    'A library symbol was opened.',
    z.object({ slug: z.string().max(60) }),
  ),
  push_sent: event(
    'server',
    ['posthog'],
    'A push notification was sent.',
    z.object({ type: z.enum(['interpretation_ready', 'video_ready', 'image_ready', 'reminder']) }),
  ),
  push_opened: event(
    'client',
    ['posthog'],
    'The app was opened from a push.',
    z.object({ type: z.enum(['interpretation_ready', 'video_ready', 'image_ready', 'reminder']) }),
  ),

  // ---------- Monetization ----------
  subscription_changed: event(
    'server',
    ['posthog'],
    'The subscription state changed (from a RevenueCat webhook).',
    z.object({
      status: SubscriptionStatusSchema,
      plan: PlanIdSchema.nullable(),
      store: StoreSchema.nullable(),
      rcEvent: z.string().max(40),
      isTrial: z.boolean(),
    }),
  ),
  trial_started: event(
    'revenuecat',
    ['posthog', 'mmp', 'meta', 'tiktok'],
    'Trial started (RevenueCat integration; Meta/TikTok via the MMP). Revenue events carry price and currency.',
    none,
  ),
  subscription_purchased: event(
    'revenuecat',
    ['posthog', 'mmp', 'meta', 'tiktok'],
    'First paid period (trial converted or direct purchase).',
    none,
  ),
  subscription_renewed: event('revenuecat', ['posthog', 'mmp'], 'A renewal was charged.', none),
  subscription_cancelled: event('revenuecat', ['posthog'], 'Auto-renew was turned off.', none),
  ad_spend_recorded: event(
    'server',
    ['posthog'],
    'A day of ad spend of one campaign, imported from the network (distinct id "dreamer-marketing"); the C of CAC on the Gate 1 dashboard.',
    z.object({
      network: z.string().max(20),
      campaign: z.string().max(200),
      creative: z.string().max(200),
      spendUsd: z.number().min(0),
      date: z.iso.date(),
    }),
  ),
  // ---------- Web interpreter (dreamerapp.io/dream-interpreter) ----------
  // Sent by the site through the API (distinct id "web_<device hash>"); the
  // key metric is appstore_click per result_view.
  interpret_submit: event(
    'server',
    ['posthog'],
    'A visitor asked the web interpreter for an interpretation.',
    z.object({ platform: WebPlatformSchema }),
  ),
  result_view: event(
    'server',
    ['posthog'],
    'The web interpretation was shown.',
    z.object({ platform: WebPlatformSchema }),
  ),
  locked_lens_click: event(
    'server',
    ['posthog'],
    'A visitor tapped a locked part of the web result (another lens, the image, voice, journal).',
    z.object({
      platform: WebPlatformSchema,
      locked: z.enum(['spiritual', 'dreamBook', 'image', 'voice', 'journal']).optional(),
    }),
  ),
  appstore_click: event(
    'server',
    ['posthog'],
    'A visitor of the site followed an App Store link (button, QR code, locked part, share page).',
    z.object({
      platform: WebPlatformSchema,
      cta: z
        .enum(['button', 'qr', 'locked', 'share_page', 'send_to_phone', 'android_waitlist'])
        .optional(),
    }),
  ),
  email_submit: event(
    'server',
    ['posthog'],
    'A visitor left an email: "Send to my phone" or the Android waitlist.',
    z.object({
      platform: WebPlatformSchema,
      cta: z
        .enum(['button', 'qr', 'locked', 'share_page', 'send_to_phone', 'android_waitlist'])
        .optional(),
    }),
  ),
  limit_reached: event(
    'server',
    ['posthog'],
    'A free or anti-abuse limit refused a request.',
    z.object({
      limit: z.enum(['free_interpretation', ...AI_DAILY_LIMITS]),
      paywallVariant: PaywallVariantSchema.optional(),
    }),
  ),
} as const;

export type EventName = keyof typeof TRACKING_PLAN;

/**
 * Person properties the API sets in PostHog. `paywall_variant` is what the
 * experiment is analysed by - every funnel can be split by it.
 */
export const PERSON_PROPERTIES = z.object({ paywall_variant: PaywallVariantSchema });
export type PersonProperties = z.infer<typeof PERSON_PROPERTIES>;
export type EventProperties<E extends EventName> = z.infer<(typeof TRACKING_PLAN)[E]['properties']>;

/** Events the API itself sends (the analytics service accepts only these). */
export type ServerEventName = {
  [E in EventName]: (typeof TRACKING_PLAN)[E]['owner'] extends 'server' ? E : never;
}[EventName];

export const EVENT_NAMES = Object.keys(TRACKING_PLAN) as EventName[];

/** Property keys that may carry personal content - never sent anywhere. */
export const FORBIDDEN_PROPERTY_KEYS = [
  'text',
  'transcript',
  'notes',
  'title',
  'email',
  'name',
  'token',
  'identityToken',
  'refreshToken',
  'accessToken',
  'forYou',
  'lenses',
  'prompt',
  'imagePrompt',
] as const;

/**
 * Validates the properties of an event against the plan and refuses personal
 * content. Throws on a violation: a wrong event is a bug to fix, not data to
 * send.
 */
export function analyticsProperties<E extends EventName>(
  name: E,
  properties: unknown,
): EventProperties<E> {
  if (properties && typeof properties === 'object') {
    const leaked = Object.keys(properties).filter((key) =>
      (FORBIDDEN_PROPERTY_KEYS as readonly string[]).includes(key),
    );
    if (leaked.length > 0)
      throw new Error(`Analytics event ${name} carries personal fields: ${leaked.join(', ')}`);
  }
  return TRACKING_PLAN[name].properties.parse(properties) as EventProperties<E>;
}

/** Text length bucket for dream_created (the only thing analytics learns about a text). */
export function textLengthBucket(length: number): 'short' | 'medium' | 'long' {
  if (length < 150) return 'short';
  if (length < 600) return 'medium';
  return 'long';
}
