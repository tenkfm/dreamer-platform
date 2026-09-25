import { Injectable, Logger } from '@nestjs/common';
import { SignJWT, importPKCS8 } from 'jose';
import { AppConfigService } from '../../config/app-config.service';
import { APPLE_ISSUER } from './apple-identity.verifier';

/**
 * Apple's REST API for Sign in with Apple, used for exactly two things:
 * exchanging the one-time authorization code for a refresh token at sign-in,
 * and revoking that token when the account is deleted (App Review 5.1.1(v)
 * requires the grant to be revoked, not just our rows deleted).
 *
 * Without the Sign in with Apple key (.p8) both are skipped with a warning -
 * sign-in itself only needs the identity token.
 */
@Injectable()
export class AppleAuthClient {
  private readonly logger = new Logger(AppleAuthClient.name);

  constructor(private readonly config: AppConfigService) {}

  get configured(): boolean {
    return this.config.warnIfMissing(
      'Apple token revocation',
      'APPLE_TEAM_ID',
      'APPLE_SIWA_KEY_ID',
      'APPLE_SIWA_PRIVATE_KEY',
    );
  }

  /** client_secret: an ES256 JWT signed with our Sign in with Apple key, valid 5 minutes. */
  private async clientSecret(): Promise<string> {
    const key = await importPKCS8(
      this.config.get('APPLE_SIWA_PRIVATE_KEY').replace(/\\n/g, '\n'),
      'ES256',
    );
    return new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: this.config.get('APPLE_SIWA_KEY_ID') })
      .setIssuer(this.config.get('APPLE_TEAM_ID'))
      .setSubject(this.config.get('APPLE_BUNDLE_ID'))
      .setAudience(APPLE_ISSUER)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(key);
  }

  private async post(path: string, body: Record<string, string>): Promise<Response> {
    const form = new URLSearchParams({
      client_id: this.config.get('APPLE_BUNDLE_ID'),
      client_secret: await this.clientSecret(),
      ...body,
    });
    return fetch(`${APPLE_ISSUER}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
      signal: AbortSignal.timeout(10_000),
    });
  }

  /** The refresh token for a fresh authorization code, or null (not configured, or Apple refused). */
  async exchangeCode(authorizationCode: string): Promise<string | null> {
    if (!this.configured) return null;
    try {
      const response = await this.post('/auth/token', {
        code: authorizationCode,
        grant_type: 'authorization_code',
      });
      if (!response.ok) {
        this.logger.warn(`Apple code exchange refused: HTTP ${response.status}`);
        return null;
      }
      const data = (await response.json()) as { refresh_token?: string };
      return data.refresh_token ?? null;
    } catch (error) {
      this.logger.warn(`Apple code exchange failed: ${(error as Error).message}`);
      return null;
    }
  }

  /** Revokes the user's grant. True when Apple confirmed (or there was nothing to revoke). */
  async revoke(refreshToken: string): Promise<boolean> {
    if (!this.configured) return false;
    const response = await this.post('/auth/revoke', {
      token: refreshToken,
      token_type_hint: 'refresh_token',
    });
    if (!response.ok) throw new Error(`Apple revoke failed: HTTP ${response.status}`);
    return true;
  }
}
