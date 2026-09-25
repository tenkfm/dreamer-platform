import { z } from 'zod';
import { IsoDateTimeSchema } from './common';

/** POST /v1/attest/challenge - a one-time challenge for attesting a new device key. */
export const AttestChallengeSchema = z.object({
  challenge: z.string(),
  expiresAt: IsoDateTimeSchema,
});
export type AttestChallenge = z.infer<typeof AttestChallengeSchema>;

/** POST /v1/attest/keys - the result of `DCAppAttestService.attestKey(keyId, SHA256(challenge))`. */
export const RegisterAttestKeySchema = z.object({
  keyId: z.string().min(1).max(100),
  /** The attestation object, base64. */
  attestation: z.string().min(1).max(20_000),
  challenge: z.string().min(1).max(100),
});
export type RegisterAttestKey = z.infer<typeof RegisterAttestKeySchema>;

/** Headers of a request to an attested endpoint. */
export const ATTEST_HEADERS = {
  keyId: 'x-app-attest-key-id',
  /** base64 of `generateAssertion(keyId, SHA256("<METHOD> <path with query>\n" + body bytes))`. */
  assertion: 'x-app-attest-assertion',
} as const;
