import { testDatabaseUrl } from './database';

/*
  Tests run with NODE_ENV=test and a throwaway configuration of their own:
  the test database (dreamer_test, direct connection), Redis database 1 (the
  dev app uses 0) and silent logs. Values already in the environment win for
  the infrastructure URLs (CI provides its own services).
*/
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL ??= 'silent';
process.env.JWT_SECRET ??= 'test-secret-that-is-long-enough-to-pass';
process.env.RUN_WORKERS ??= 'false';
process.env.DIRECT_URL ??= 'postgresql://dreamer:dreamer@localhost:57432/dreamer';
process.env.REDIS_URL = `${(process.env.REDIS_URL ?? 'redis://localhost:57379').replace(/\/\d+$/, '')}/1`;
process.env.DATABASE_URL = testDatabaseUrl();
// The webhook secret of the tests (a fixed value, so fixtures can send it).
process.env.REVENUECAT_WEBHOOK_AUTH = 'Bearer test-revenuecat-webhook';
process.env.GOOGLE_SIGNIN_CLIENT_IDS =
  'test-ios.apps.googleusercontent.com, test-web.apps.googleusercontent.com';
process.env.KIE_CALLBACK_URL = 'https://api.dreamer.test/v1/webhooks/kie';
process.env.KIE_CALLBACK_SECRET = 'test-kie-callback-secret';
process.env.KIE_IMAGE_MODEL = 'google/nano-banana';
// The product's daily limits, whatever a developer's .env says: CI runs with these.
process.env.AI_LIMIT_INTERPRETATIONS_PER_DAY = '3';
process.env.AI_LIMIT_IMAGE_REGEN_PER_DAY = '3';
process.env.AI_LIMIT_TTS_ALT_PER_DAY = '10';
process.env.ADMIN_BASIC_AUTH_USER = 'admin@dreamer.test';
process.env.ADMIN_BASIC_AUTH_PASSWORD = 'test-admin-password';
process.env.ADMIN_SESSION_SECRET = 'test-admin-session-secret-long-enough';
// Provider keys are never used by tests, even if a developer's .env has them.
for (const key of [
  'KIE_API_KEY',
  'RESEND_API_KEY',
  'REVENUECAT_API_KEY',
  'POSTHOG_KEY',
  'GOOGLE_AI_STUDIO_API_KEY',
  'ELEVENLABS_API_KEY',
  'R2_ACCESS_KEY_ID',
  'APNS_PRIVATE_KEY',
  'APPLE_SIWA_PRIVATE_KEY',
  'ALERTS_TELEGRAM_BOT_TOKEN',
]) {
  process.env[key] = '';
}
