import { z } from 'zod';
import { IsoDateTimeSchema, UuidSchema } from './common';

/** POST /v1/auth/apple - the result of ASAuthorizationAppleIDCredential. */
export const AppleSignInSchema = z.object({
  identityToken: z.string().min(20),
  /** Exchanged for an Apple refresh token (needed to revoke on account deletion). */
  authorizationCode: z.string().min(1).optional(),
  /** Raw nonce whose SHA-256 was sent to Apple; checked against the token. */
  nonce: z.string().min(1).optional(),
  /** Apple sends the name only on the very first sign-in. */
  fullName: z
    .object({ givenName: z.string().nullable(), familyName: z.string().nullable() })
    .partial()
    .optional(),
});
export type AppleSignIn = z.infer<typeof AppleSignInSchema>;

/** POST /v1/auth/google - the ID token from Google Sign-In (GIDSignIn on iOS). */
export const GoogleSignInSchema = z.object({
  idToken: z.string().min(20),
  /** The nonce the app passed to Google Sign-In, when it passed one; checked against the token. */
  nonce: z.string().min(1).optional(),
});
export type GoogleSignIn = z.infer<typeof GoogleSignInSchema>;

/** POST /v1/auth/email/request */
export const EmailSignInRequestSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
});
export type EmailSignInRequest = z.infer<typeof EmailSignInRequestSchema>;

/** POST /v1/auth/email/verify - the token from the universal link. */
export const EmailSignInVerifySchema = z.object({ token: z.string().min(20).max(200) });
export type EmailSignInVerify = z.infer<typeof EmailSignInVerifySchema>;

/** POST /v1/auth/refresh */
export const RefreshRequestSchema = z.object({ refreshToken: z.string().min(20).max(200) });
export type RefreshRequest = z.infer<typeof RefreshRequestSchema>;

/** POST /v1/auth/logout - revokes this refresh token (and its family). */
export const LogoutRequestSchema = z.object({
  refreshToken: z.string().min(20).max(200).optional(),
});
export type LogoutRequest = z.infer<typeof LogoutRequestSchema>;

/** Every successful sign-in and refresh. Keep both tokens in the Keychain. */
export const AuthTokensSchema = z.object({
  accessToken: z.string(),
  accessExpiresAt: IsoDateTimeSchema,
  refreshToken: z.string(),
  refreshExpiresAt: IsoDateTimeSchema,
  user: z.object({
    id: UuidSchema,
    /** True on the first sign-in: the app sends the quiz answers next (PATCH /v1/me). */
    isNew: z.boolean(),
  }),
});
export type AuthTokens = z.infer<typeof AuthTokensSchema>;

/** Accepted and sent (or silently ignored for an unknown address - no account enumeration). */
export const EmailSentSchema = z.object({ sent: z.literal(true) });
export type EmailSent = z.infer<typeof EmailSentSchema>;
