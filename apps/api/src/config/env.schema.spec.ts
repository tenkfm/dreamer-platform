import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.schema';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  JWT_SECRET: 'x'.repeat(32),
};

describe('validateEnv', () => {
  it('fills safe defaults and treats blank keys as unset', () => {
    const env = validateEnv({ ...base, KIE_API_KEY: '   ' });
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3100,
      RUN_WORKERS: true,
      QUEUE_PREFIX: 'dreamer',
    });
    expect(env.KIE_API_KEY).toBe('');
  });

  it('reads RUN_WORKERS as a boolean', () => {
    expect(validateEnv({ ...base, RUN_WORKERS: 'false' }).RUN_WORKERS).toBe(false);
  });

  it('refuses to start without a database or with a weak JWT secret, naming every problem', () => {
    expect(() => validateEnv({ JWT_SECRET: 'short' })).toThrow(/DATABASE_URL[\s\S]*JWT_SECRET/);
  });

  it('never echoes a value back', () => {
    try {
      validateEnv({ ...base, JWT_SECRET: 'super-secret-but-short' });
      expect.unreachable();
    } catch (error) {
      expect((error as Error).message).not.toContain('super-secret-but-short');
    }
  });

  it('rejects a malformed token lifetime', () => {
    expect(() => validateEnv({ ...base, JWT_ACCESS_TTL: 'soon' })).toThrow(/JWT_ACCESS_TTL/);
  });

  it('demands the security secrets in production only', () => {
    expect(() => validateEnv({ ...base, NODE_ENV: 'production' })).toThrow(
      /ENCRYPTION_KEY is required in production[\s\S]*KIE_CALLBACK_SECRET/,
    );
    expect(
      validateEnv({
        ...base,
        NODE_ENV: 'production',
        DIRECT_URL: 'postgresql://u:p@db:5432/db',
        ENCRYPTION_KEY: 'k',
        KIE_CALLBACK_SECRET: 's',
        REVENUECAT_WEBHOOK_AUTH: 'r',
        ADMIN_SESSION_SECRET: 'a',
      }).NODE_ENV,
    ).toBe('production');
  });
});
