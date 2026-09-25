import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { AppException } from '../../common/errors/app-exception';
import { AppConfigService } from '../../config/app-config.service';

export const APPLE_ISSUER = 'https://appleid.apple.com';
/** Injection token of Apple's signing keys - the real JWKS in the app, a local key set in tests. */
export const APPLE_JWKS = Symbol('APPLE_JWKS');

export const appleJwksProvider = {
  provide: APPLE_JWKS,
  // jose caches the keys and refetches on an unknown `kid` (Apple rotates them).
  useFactory: (): JWTVerifyGetKey => createRemoteJWKSet(new URL(`${APPLE_ISSUER}/auth/keys`)),
};

export interface AppleIdentity {
  /** Stable user id at Apple - the account key (email may be hidden). */
  sub: string;
  email: string | null;
  emailVerified: boolean;
  /** privaterelay.appleid.com address ("Hide My Email"). */
  isPrivateEmail: boolean;
}

/**
 * Verifies an identity token from Sign in with Apple: signature against
 * Apple's JWKS, issuer, audience = our bundle id, expiry, and - when the app
 * sent one - the nonce (the token carries SHA-256 of the raw nonce).
 */
@Injectable()
export class AppleIdentityVerifier {
  constructor(
    @Inject(APPLE_JWKS) private readonly keys: JWTVerifyGetKey,
    private readonly config: AppConfigService,
  ) {}

  async verify(identityToken: string, rawNonce?: string): Promise<AppleIdentity> {
    let payload: Record<string, unknown>;
    try {
      ({ payload } = await jwtVerify(identityToken, this.keys, {
        issuer: APPLE_ISSUER,
        audience: this.config.get('APPLE_BUNDLE_ID'),
        algorithms: ['RS256'],
        clockTolerance: 30,
      }));
    } catch (error) {
      const expired = error instanceof errors.JWTExpired;
      throw new AppException(
        'AUTH_INVALID_TOKEN',
        expired ? 'Apple sign-in expired, try again' : 'Invalid Apple identity token',
      );
    }

    if (rawNonce !== undefined) {
      const expected = createHash('sha256').update(rawNonce).digest('hex');
      if (payload.nonce !== expected)
        throw new AppException('AUTH_INVALID_TOKEN', 'Apple sign-in nonce does not match');
    }
    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
      throw new AppException('AUTH_INVALID_TOKEN', 'Apple identity token has no subject');
    }
    const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : null;
    return {
      sub: payload.sub,
      email,
      // Apple sends booleans as strings in some token versions.
      emailVerified: payload.email_verified === true || payload.email_verified === 'true',
      isPrivateEmail: payload.is_private_email === true || payload.is_private_email === 'true',
    };
  }
}
