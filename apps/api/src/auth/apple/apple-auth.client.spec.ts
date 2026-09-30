import { decodeJwt, decodeProtectedHeader, exportPKCS8, generateKeyPair } from 'jose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppConfigService } from '../../config/app-config.service';
import { AppleAuthClient } from './apple-auth.client';

const configWith = (values: Record<string, string>) =>
  ({
    get: (key: string) => values[key] ?? '',
    warnIfMissing: (_feature: string, ...keys: string[]) => keys.every((k) => !!values[k]),
  }) as unknown as AppConfigService;

describe('AppleAuthClient', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('skips the exchange without the Sign in with Apple key', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const client = new AppleAuthClient(configWith({ APPLE_BUNDLE_ID: 'com.braincode.dreamer.io' }));
    expect(await client.exchangeCode('code')).toBeNull();
    expect(await client.revoke('token')).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('exchanges the code with an ES256 client secret and revokes the token', async () => {
    const { privateKey } = await generateKeyPair('ES256', { extractable: true });
    const client = new AppleAuthClient(
      configWith({
        APPLE_BUNDLE_ID: 'com.braincode.dreamer.io',
        APPLE_TEAM_ID: 'TEAM123456',
        APPLE_SIWA_KEY_ID: 'KEY1234567',
        APPLE_SIWA_PRIVATE_KEY: await exportPKCS8(privateKey),
      }),
    );
    const calls: Array<{ url: string; form: URLSearchParams }> = [];
    vi.stubGlobal('fetch', async (url: string, init: { body: URLSearchParams }) => {
      calls.push({ url, form: init.body });
      return new Response(
        url.endsWith('/auth/token') ? JSON.stringify({ refresh_token: 'apple-refresh' }) : '',
        { status: 200 },
      );
    });

    expect(await client.exchangeCode('one-time-code')).toBe('apple-refresh');
    expect(await client.revoke('apple-refresh')).toBe(true);

    expect(calls.map((c) => c.url)).toEqual([
      'https://appleid.apple.com/auth/token',
      'https://appleid.apple.com/auth/revoke',
    ]);
    const secret = calls[0]!.form.get('client_secret')!;
    expect(decodeProtectedHeader(secret)).toMatchObject({ alg: 'ES256', kid: 'KEY1234567' });
    expect(decodeJwt(secret)).toMatchObject({
      iss: 'TEAM123456',
      sub: 'com.braincode.dreamer.io',
      aud: 'https://appleid.apple.com',
    });
    expect(calls[0]!.form.get('code')).toBe('one-time-code');
    expect(calls[1]!.form.get('token_type_hint')).toBe('refresh_token');
  });

  it('treats a refused exchange as no token', async () => {
    const { privateKey } = await generateKeyPair('ES256', { extractable: true });
    const client = new AppleAuthClient(
      configWith({
        APPLE_BUNDLE_ID: 'b',
        APPLE_TEAM_ID: 't',
        APPLE_SIWA_KEY_ID: 'k',
        APPLE_SIWA_PRIVATE_KEY: await exportPKCS8(privateKey),
      }),
    );
    vi.stubGlobal('fetch', async () => new Response('{"error":"invalid_grant"}', { status: 400 }));
    expect(await client.exchangeCode('stale')).toBeNull();
  });
});
