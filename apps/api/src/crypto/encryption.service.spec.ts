import { describe, expect, it } from 'vitest';
import type { AppConfigService } from '../config/app-config.service';
import { EncryptionService } from './encryption.service';
import { randomToken, safeEqual, sha256 } from './tokens';

const config = (values: Record<string, string>) =>
  ({ get: (key: string) => values[key] ?? '' }) as unknown as AppConfigService;

describe('EncryptionService', () => {
  const service = new EncryptionService(
    config({ ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64') }),
  );

  it('round-trips text, with a fresh IV every time', () => {
    const a = service.encrypt('I was back in my grandmother’s house');
    const b = service.encrypt('I was back in my grandmother’s house');
    expect(a).not.toBe(b);
    expect(service.decrypt(a)).toBe('I was back in my grandmother’s house');
    expect(service.isEncrypted(a)).toBe(true);
    expect(service.isEncrypted('plain text')).toBe(false);
  });

  it('refuses tampered data and a wrong key', () => {
    const sealed = service.encrypt('secret');
    const parts = sealed.split(':');
    parts[3] = Buffer.from('other').toString('base64url');
    expect(() => service.decrypt(parts.join(':'))).toThrow();
    const other = new EncryptionService(
      config({ ENCRYPTION_KEY: Buffer.alloc(32, 9).toString('base64') }),
    );
    expect(() => other.decrypt(sealed)).toThrow();
  });

  it('rejects a key of the wrong size and falls back to a dev key without one', () => {
    expect(() => new EncryptionService(config({ ENCRYPTION_KEY: 'c2hvcnQ=' }))).toThrow(/32 bytes/);
    const dev = new EncryptionService(config({ JWT_SECRET: 'x'.repeat(32) }));
    expect(dev.decrypt(dev.encrypt('ok'))).toBe('ok');
  });
});

describe('tokens', () => {
  it('makes url-safe random tokens and stable hashes', () => {
    expect(randomToken()).toMatch(/^[\w-]{43}$/);
    expect(sha256('a')).toBe(sha256('a'));
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });
});
