import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type JWTVerifyGetKey } from 'jose';
import { createHash } from 'node:crypto';

/**
 * A stand-in for Apple: our own RSA key pair published as a local JWKS, and
 * identity tokens signed with it - so the verifier runs for real, offline.
 */
export async function fakeApple(bundleId = 'com.braincode.dreamer.io') {
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'RS256', use: 'sig' };
  const jwks: JWTVerifyGetKey = createLocalJWKSet({ keys: [jwk] });

  async function token(
    claims: Record<string, unknown> & { sub: string },
    options: {
      audience?: string;
      expiresIn?: string | number;
      key?: Parameters<SignJWT['sign']>[0];
      issuer?: string;
    } = {},
  ) {
    return new SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
      .setIssuer(options.issuer ?? 'https://appleid.apple.com')
      .setAudience(options.audience ?? bundleId)
      .setIssuedAt()
      .setExpirationTime(options.expiresIn ?? '10m')
      .sign(options.key ?? privateKey);
  }

  const nonceHash = (raw: string) => createHash('sha256').update(raw).digest('hex');
  return { jwks, token, nonceHash };
}
