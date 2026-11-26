import { z } from 'zod';

/*
  Single source of truth for runtime configuration (names: docs/01-decisions).

  Third-party credentials are optional so the stack boots locally without them:
  the client that needs a missing key stays dormant - mocked - and says so once
  (`AppConfigService.warnIfMissing`). What must never be missing in production
  is checked below, so a misconfigured deploy refuses to start instead of
  running half-armed.
*/

export const AiPricesSchema = z.object({
  models: z
    .record(
      z.string(),
      z.object({ inputPerMTok: z.number().min(0), outputPerMTok: z.number().min(0) }),
    )
    .default({}),
  /** USD per kie.ai credit (images, voice, and LLM calls that report credits). */
  kieCreditUsd: z.number().min(0).optional(),
  /** Flat USD per call, for providers that bill per request (keyed by model). */
  perCall: z.record(z.string(), z.number().min(0)).default({}),
});
export type AiPrices = z.infer<typeof AiPricesSchema>;

const flag = z
  .enum(['true', 'false'])
  .default('true')
  .transform((value) => value === 'true');

/** Blank means "not set" - an empty line in .env must not count as a value. */
const optional = z.string().trim().default('');

const positiveInt = (fallback: number) => z.coerce.number().int().positive().default(fallback);

/** "15m", "60d", "3600s" - the JWT TTL format. */
const duration = z.string().regex(/^\d+[smhd]$/, 'Use a number with s, m, h or d, e.g. 15m');

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: positiveInt(3100),
    APP_URL: z.string().url().default('http://localhost:3100'),
    /**
     * Base of the universal links that open the app (email sign-in). The
     * apple-app-site-association file must be served from this host.
     */
    APP_LINK_BASE_URL: z.string().url().default('http://localhost:3100'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    /**
     * Whether this process also consumes the queues. True locally and in tests;
     * production runs the same image twice - api (false) and one worker (true) -
     * because a second consumer would run every repeatable job twice.
     */
    RUN_WORKERS: flag,

    DATABASE_URL: z.string().min(1),
    DIRECT_URL: optional,
    REDIS_URL: z.string().min(1).default('redis://localhost:57379'),
    QUEUE_PREFIX: z.string().min(1).default('dreamer'),

    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
    JWT_ACCESS_TTL: duration.default('15m'),
    /** Counted from the last refresh: an app opened at least once in this time stays signed in. */
    JWT_REFRESH_TTL: duration.default('365d'),
    /** A rotated refresh token sent again this soon is a retry (lost answer), not theft. */
    JWT_REFRESH_REUSE_GRACE: duration.default('60s'),
    APPLE_TEAM_ID: optional,
    APPLE_BUNDLE_ID: z.string().default('com.braincode.dreamer.io'),
    /**
     * Google Sign-In OAuth client ids, comma-separated (the iOS client, later
     * the web one): the audiences an ID token may carry. Empty = Google sign-in off.
     */
    GOOGLE_SIGNIN_CLIENT_IDS: optional,
    APPLE_SIWA_KEY_ID: optional,
    APPLE_SIWA_PRIVATE_KEY: optional,

    APNS_KEY_ID: optional,
    APNS_PRIVATE_KEY: optional,
    APNS_ENV: z.enum(['sandbox', 'production']).default('sandbox'),

    RESEND_API_KEY: optional,
    RESEND_FROM_EMAIL: optional,

    R2_ACCOUNT_ID: optional,
    R2_ACCESS_KEY_ID: optional,
    R2_SECRET_ACCESS_KEY: optional,
    R2_BUCKET: z.string().default('dreamer-media-dev'),
    R2_ENDPOINT: optional,
    R2_PUBLIC_BASE_URL: optional,
    R2_SIGNED_URL_TTL_SECONDS: positiveInt(3600),

    KIE_API_KEY: optional,
    KIE_BASE_URL: z.string().default('https://api.kie.ai'),
    KIE_LLM_BASE_URL: optional,
    KIE_LLM_MODEL: optional,
    KIE_IMAGE_MODEL: optional,
    KIE_VIDEO_MODEL: optional,
    KIE_CALLBACK_URL: optional,
    KIE_CALLBACK_SECRET: optional,
    /** Polling fallback: first check after this long without a callback, then every KIE_POLL_EVERY_SEC. */
    KIE_POLL_AFTER_SEC: positiveInt(15),
    KIE_POLL_EVERY_SEC: positiveInt(5),
    /** A task still unfinished after this is failed. */
    KIE_TASK_TIMEOUT_SEC: positiveInt(180),
    /** kie.ai has no response_format for Gemini: `tools` (tool calling) or `json` (JSON in the prompt + zod). */
    KIE_LLM_STRUCTURED: z.enum(['tools', 'json']).default('tools'),
    /**
     * How kie.ai serves the LLM: `gemini` - Gemini's own API
     * (KIE_LLM_BASE_URL=https://api.kie.ai/gemini/v1, KIE_LLM_MODEL=gemini-3-6-flash);
     * `openai` - an OpenAI-compatible endpoint (KIE_LLM_STRUCTURED applies).
     */
    KIE_LLM_PROTOCOL: z.enum(['gemini', 'openai']).default('gemini'),
    GOOGLE_AI_STUDIO_API_KEY: optional,
    GOOGLE_AI_STUDIO_BASE_URL: z
      .string()
      .default('https://generativelanguage.googleapis.com/v1beta/openai/'),
    GEMINI_FALLBACK_MODEL: optional,
    /**
     * Embeddings for the knowledge base search (BE-17), Gemini's native API with the
     * GOOGLE_AI_STUDIO_API_KEY. Without a model the API runs on a deterministic mock.
     */
    EMBEDDING_MODEL: optional,
    EMBEDDING_BASE_URL: z.string().default('https://generativelanguage.googleapis.com/v1beta'),
    /** Vector length asked of the model (Matryoshka truncation); cards and queries must match. */
    EMBEDDING_DIM: positiveInt(768),
    EMBEDDING_TIMEOUT_MS: positiveInt(10_000),
    /** Passed to both providers; tuned against latency on the eval (docs/ai.md). */
    LLM_REASONING_EFFORT: z.enum(['none', 'minimal', 'low', 'medium', 'high']).default('low'),
    /** One LLM call; past it the call counts as failed and the fallback takes over. */
    LLM_TIMEOUT_MS: positiveInt(25_000),
    /**
     * Which LLM is asked first; the other is the fallback. Google by Tony's
     * decision (2026-09-30): faster and steadier than kie.ai's Gemini that week.
     */
    LLM_PRIMARY: z.enum(['google', 'kie']).default('google'),
    /** kie.ai's own timeout - it answers slower than Google (p95 ~22 s on staging). */
    KIE_LLM_TIMEOUT_MS: positiveInt(40_000),
    /**
     * Stream the main lens with a separate call while the full interpretation
     * is written (first text on screen in seconds). Off: one call, no text
     * events before `ready`. docs/ai.md records which was measured faster.
     */
    /**
     * The Psychology lens from the research knowledge base (BE-17, docs/knowledge-base.md):
     * `on` - every dream gets a research reading, and a dream created with `dialogue: true`
     * may get questions first; `off` - the LLM writes it as before.
     */
    INTERPRET_KB: z.enum(['off', 'on']).default('off'),
    /** Model for the dialogue's decisions and the reading (Google AI Studio); empty = GEMINI_FALLBACK_MODEL. */
    KB_LLM_MODEL: optional,
    /** Interpretation prompt with INTERPRET_KB=on: the dictionary grounds Dream book and Spiritual. */
    PROMPT_VERSION_INTERPRET_KB: z
      .string()
      .regex(/^[\w.-]+$/)
      .default('v1.2'),
    /** Rounds of questions at most, 1-3 questions each. */
    KB_MAX_ROUNDS: z.coerce.number().int().min(0).max(3).default(2),
    /** Findings the search hands to the decision and the reading. */
    KB_TOP_K: positiveInt(14),
    LLM_STREAM_MAIN_LENS: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    /** Prompt files in apps/api/prompts/<name>/<version>.md - a new version needs no code change. */
    PROMPT_VERSION_INTERPRET: z
      .string()
      .regex(/^[\w.-]+$/)
      .default('v1'),
    /** Prompt of the free web interpreter (prompts/web-interpret). */
    PROMPT_VERSION_WEB_INTERPRET: z
      .string()
      .regex(/^[\w.-]+$/)
      .default('v1'),
    /**
     * Prices, JSON: { "models": { "<model>": { "inputPerMTok": 0.3, "outputPerMTok": 2.5 } },
     * "kieCreditUsd": 0.005 }. Costs come from here only - never hardcoded.
     */
    AI_PRICES: z
      .string()
      .default('{}')
      .transform((raw, ctx) => {
        try {
          return AiPricesSchema.parse(JSON.parse(raw));
        } catch {
          ctx.addIssue({
            code: 'custom',
            message:
              'AI_PRICES must be JSON: { models: { <model>: { inputPerMTok, outputPerMTok } }, kieCreditUsd }',
          });
          return z.NEVER;
        }
      }),
    ELEVENLABS_API_KEY: optional,
    /** Kill switch for voice-overs (cost, an outage): false -> TTS_UNAVAILABLE, the app reads with the system voice. */
    TTS_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    ELEVENLABS_BASE_URL: z.string().default('https://api.elevenlabs.io/v1'),
    /** The voices are in src/voice/voices.ts (the user picks one). */
    ELEVENLABS_MODEL: z.string().default('eleven_v4'),
    STT_MODEL: optional,

    /** API v2 secret key, "Customer information: Read & Write" is enough. */
    REVENUECAT_API_KEY: optional,
    REVENUECAT_PROJECT_ID: optional,
    REVENUECAT_WEBHOOK_AUTH: optional,

    POSTHOG_KEY: optional,
    POSTHOG_HOST: z.string().default('https://eu.i.posthog.com'),
    /** Personal API key + project id: only for deleting a person on account deletion (GDPR). */
    POSTHOG_PERSONAL_API_KEY: optional,
    POSTHOG_PROJECT_ID: optional,

    /** 32 bytes, base64 - AES-256-GCM key for dream texts and notes at rest. */
    ENCRYPTION_KEY: optional,

    ADMIN_SESSION_SECRET: optional,
    ADMIN_BASIC_AUTH_USER: optional,
    ADMIN_BASIC_AUTH_PASSWORD: optional,

    ALERTS_TELEGRAM_BOT_TOKEN: optional,
    ALERTS_TELEGRAM_CHAT_ID: optional,
    /** Where alerts go when Telegram is not set up (through Resend). */
    ALERTS_EMAIL: optional,
    /** Health check window and thresholds (BE-09.3). */
    ALERT_WINDOW_MIN: positiveInt(15),
    ALERT_FAILED_SHARE: z.coerce.number().min(0).max(1).default(0.05),
    /** Fewer finished jobs than this in the window say nothing - no alert on 1 of 2. */
    ALERT_MIN_JOBS: positiveInt(5),
    /** A provider failing this share of calls (the fallback may hide it from users). */
    ALERT_PROVIDER_FAILED_SHARE: z.coerce.number().min(0).max(1).default(0.2),
    ALERT_P95_INTERPRET_MS: positiveInt(30_000),
    /** AI spend of the UTC day; 0 = no cost alert. */
    ALERT_DAILY_COST_USD: z.coerce.number().min(0).default(0),
    /** No successful nightly backup for this many hours alerts (BE-12.4); 0 = off. */
    ALERT_BACKUP_MAX_AGE_H: z.coerce.number().min(0).default(0),

    AI_LIMIT_INTERPRETATIONS_PER_DAY: positiveInt(3),
    AI_LIMIT_IMAGE_REGEN_PER_DAY: positiveInt(3),
    AI_LIMIT_TTS_ALT_PER_DAY: positiveInt(10),
    /** Chromium for the share card; empty = Playwright's own, else a system Chrome. */
    CHROMIUM_PATH: optional,
    /**
     * App Attest on the costly endpoints (BE-10.3): off, log (verify and log
     * failures, let requests through - the first week), enforce (403
     * ATTESTATION_REQUIRED).
     */
    APP_ATTEST_MODE: z.enum(['off', 'log', 'enforce']).default('log'),
    /** Apple App Attestation Root CA (PEM), from apple.com/certificateauthority. */
    APP_ATTEST_ROOT_CA: optional,
    /**
     * Requests per minute per client IP, every route. Behind a carrier NAT many
     * people share an IP; a load test from one machine raises it.
     */
    THROTTLE_PER_MINUTE: positiveInt(120),
    /**
     * Swagger UI of the contract at /docs. Unset: on everywhere but production;
     * staging sets it to true for the iOS developer.
     */
    API_DOCS_ENABLED: z.enum(['true', 'false']).optional(),
    /**
     * The web interpreter (dreamerapp.io/dream-interpreter). The site's proxy
     * sends WEB_PROXY_KEY with every call; without the key these endpoints
     * answer 401 in production. TURNSTILE_SECRET_KEY switches bot checks on.
     */
    WEB_PROXY_KEY: optional,
    TURNSTILE_SECRET_KEY: optional,
    TURNSTILE_SITE_KEY: optional,
    WEB_INTERPRET_PER_DAY: positiveInt(3),
    /** Requests a minute one visitor may make to /v1/web/* (page config, interpret, events, share). */
    WEB_REQUESTS_PER_MINUTE: positiveInt(10),
    WEB_INTERPRET_PER_IP_PER_DAY: positiveInt(10),
    /** Where the site's App Store links lead (the "Send to my phone" email). */
    APP_STORE_URL: z.string().url().default('https://apps.apple.com/app/id6817921054'),
    /** The ffmpeg binary that burns dream videos (apt's in the image). */
    FFMPEG_PATH: z.string().default('ffmpeg'),
    /** Background music of a dream video, 0-1 of its loudness-matched level (0 = no music). */
    VIDEO_MUSIC_VOLUME: z.coerce.number().min(0).max(1).default(0.15),
    /** The public site - share links point here (/d/<id>). */
    WEB_SITE_URL: z.string().url().default('https://dreamerapp.io'),
    /** Share of new users (0-100) in the `oneFree` paywall variant; the rest get the hard paywall. */
    PAYWALL_ONE_FREE_PERCENT: z.coerce.number().int().min(0).max(100).default(0),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    // Secrets without which production would be insecure rather than merely degraded.
    const required = [
      'DIRECT_URL',
      'ENCRYPTION_KEY',
      'KIE_CALLBACK_SECRET',
      'REVENUECAT_WEBHOOK_AUTH',
      'ADMIN_SESSION_SECRET',
    ] as const;
    for (const key of required) {
      if (!env[key]) {
        ctx.addIssue({ code: 'custom', path: [key], message: `${key} is required in production` });
      }
    }
    // Enforcing attestation without the means to verify it would refuse every device.
    if (env.APP_ATTEST_MODE === 'enforce' && (!env.APP_ATTEST_ROOT_CA || !env.APPLE_TEAM_ID))
      ctx.addIssue({
        code: 'custom',
        path: ['APP_ATTEST_MODE'],
        message: 'APP_ATTEST_MODE=enforce needs APP_ATTEST_ROOT_CA and APPLE_TEAM_ID',
      });
  });

export type Env = z.infer<typeof envSchema>;

/**
 * Nest's `validate` hook: returns the parsed env or throws with every problem
 * at once. Values are never echoed - only which variable is wrong and why.
 */
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return result.data;
}
