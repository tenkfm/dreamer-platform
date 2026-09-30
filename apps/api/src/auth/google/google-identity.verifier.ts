import { Inject, Injectable } from '@nestjs/common';
import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { AppException } from '../../common/errors/app-exception';
import { AppConfigService } from '../../config/app-config.service';

/** Google signs ID tokens with either spelling of its issuer. */
export const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
/** Injection token of Google's signing keys - the real JWKS in the app, a local key set in tests. */
export const GOOGLE_JWKS = Symbol('GOOGLE_JWKS');

export const googleJwksProvider = {
  provide: GOOGLE_JWKS,
  // jose caches the keys and refetches on an unknown `kid` (Google rotates them daily).
  useFactory: (): JWTVerifyGetKey =>
    createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs')),
};

export interface GoogleIdentity {
  /** Stable user id at Google - the account key. */
  sub: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
}

/**
 * Verifies an ID token from Google Sign-In: signature against Google's JWKS,
 * issuer, audience = one of our OAuth client ids, expiry, and - when the app
 * sent one - the nonce (Google puts it in the token as it was given).
 */
@Injectable()
export class GoogleIdentityVerifier {
  constructor(
    @Inject(GOOGLE_JWKS) private readonly keys: JWTVerifyGetKey,
    private readonly config: AppConfigService,
  ) {}

  private get audiences(): string[] {
    return (this.config.get('GOOGLE_SIGNIN_CLIENT_IDS') ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
  }

  get configured(): boolean {
    return this.audiences.length > 0;
  }

  async verify(idToken: string, nonce?: string): Promise<GoogleIdentity> {
    if (!this.configured)
      throw new AppException('PROVIDER_UNAVAILABLE', 'Google sign-in is not configured');
    let payload: Record<string, unknown>;
    try {
      ({ payload } = await jwtVerify(idToken, this.keys, {
        issuer: GOOGLE_ISSUERS,
        audience: this.audiences,
        algorithms: ['RS256'],
        clockTolerance: 30,
      }));
    } catch (error) {
      const expired = error instanceof errors.JWTExpired;
      throw new AppException(
        'AUTH_INVALID_TOKEN',
        expired ? 'Google sign-in expired, try again' : 'Invalid Google ID token',
      );
    }
    if (nonce !== undefined && payload.nonce !== nonce)
      throw new AppException('AUTH_INVALID_TOKEN', 'Google sign-in nonce does not match');
    if (typeof payload.sub !== 'string' || payload.sub.length === 0)
      throw new AppException('AUTH_INVALID_TOKEN', 'Google ID token has no subject');
    return {
      sub: payload.sub,
      email: typeof payload.email === 'string' ? payload.email.toLowerCase() : null,
      emailVerified: payload.email_verified === true || payload.email_verified === 'true',
      name: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : null,
    };
  }
}
