import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { RefreshToken } from '@prisma/client';
import type { AuthTokens } from '@dreamer/shared';
import { durationMs } from '../common/duration';
import { AppException } from '../common/errors/app-exception';
import { AppConfigService } from '../config/app-config.service';
import { randomToken, sha256 } from '../crypto/tokens';
import { PrismaService } from '../prisma/prisma.service';

export interface AccessClaims {
  sub: string;
  typ: 'access';
}

/**
 * Access + refresh tokens for the mobile client (kept in the Keychain).
 *
 * - access: a JWT, 15 minutes, verified without the database.
 * - refresh: an opaque random token, stored only as a hash, valid for
 *   JWT_REFRESH_TTL (365 days) from its last use - an app opened now and then
 *   stays signed in. Every use rotates it; the used one is revoked.
 * - A rotated token presented again within JWT_REFRESH_REUSE_GRACE is a retry
 *   (the answer was lost on a bad network, or two requests refreshed at once):
 *   it gets a fresh pair. Later, it means the token was copied - the whole
 *   family (every descendant of that sign-in) is revoked and the device has to
 *   sign in again.
 */
@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
  ) {}

  async issue(
    userId: string,
    isNew: boolean,
    familyId: string = randomUUID(),
  ): Promise<AuthTokens> {
    return this.createPair(userId, isNew, familyId);
  }

  private async createPair(
    userId: string,
    isNew: boolean,
    familyId: string,
    id: string = randomUUID(),
  ): Promise<AuthTokens> {
    const now = Date.now();
    const accessTtl = durationMs(this.config.get('JWT_ACCESS_TTL'));
    const refreshTtl = durationMs(this.config.get('JWT_REFRESH_TTL'));
    const refreshToken = randomToken(32);
    const refreshExpiresAt = new Date(now + refreshTtl);

    const row = await this.prisma.refreshToken.create({
      data: { id, userId, familyId, tokenHash: sha256(refreshToken), expiresAt: refreshExpiresAt },
    });
    const accessToken = await this.jwt.signAsync(
      { sub: userId, typ: 'access' } satisfies AccessClaims,
      {
        expiresIn: Math.floor(accessTtl / 1000),
      },
    );
    return {
      accessToken,
      accessExpiresAt: new Date(now + accessTtl).toISOString(),
      refreshToken,
      refreshExpiresAt: refreshExpiresAt.toISOString(),
      user: { id: userId, isNew },
    };
  }

  /** Verifies an access token; the user id or AUTH_INVALID_TOKEN. */
  async verifyAccess(token: string): Promise<string> {
    try {
      const claims = await this.jwt.verifyAsync<AccessClaims>(token);
      if (claims.typ !== 'access' || typeof claims.sub !== 'string')
        throw new Error('wrong token type');
      return claims.sub;
    } catch {
      throw new AppException('AUTH_INVALID_TOKEN', 'Session expired, refresh or sign in again');
    }
  }

  /**
   * Exchanges a refresh token for a new pair. The revoke of the old token is a
   * conditional update that also names its successor, so of two concurrent
   * refreshes one rotates and the other is seen as a retry of it.
   */
  async rotate(refreshToken: string): Promise<AuthTokens> {
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
    });
    if (!row) throw new AppException('AUTH_INVALID_TOKEN', 'Unknown refresh token');
    if (row.revokedAt) return this.retryOrReuse(row);
    if (row.expiresAt <= new Date())
      throw new AppException('AUTH_INVALID_TOKEN', 'Refresh token expired, sign in again');

    const nextId = randomUUID();
    const claimed = await this.prisma.refreshToken.updateMany({
      where: { id: row.id, revokedAt: null },
      data: { revokedAt: new Date(), replacedById: nextId },
    });
    if (claimed.count === 0)
      return this.retryOrReuse(
        await this.prisma.refreshToken.findUniqueOrThrow({ where: { id: row.id } }),
      );
    return this.createPair(row.userId, false, row.familyId, nextId);
  }

  /**
   * A revoked token again. Rotated moments ago, with its successor still live
   * (not signed out since): the client never got that answer - a new pair in
   * the same family. Anything else is reuse of a copied token.
   */
  private async retryOrReuse(row: RefreshToken): Promise<AuthTokens> {
    const grace = durationMs(this.config.get('JWT_REFRESH_REUSE_GRACE'));
    if (row.replacedById && row.revokedAt && Date.now() - row.revokedAt.getTime() <= grace) {
      // Missing: the concurrent rotation is still writing it.
      const next = await this.prisma.refreshToken.findUnique({ where: { id: row.replacedById } });
      if (!next?.revokedAt) return this.createPair(row.userId, false, row.familyId);
    }
    await this.revokeFamily(row.familyId);
    throw new AppException('AUTH_INVALID_TOKEN', 'Refresh token reused - signed out for safety');
  }

  /** Signs one device out: its token and every descendant. Unknown tokens are ignored. */
  async revoke(refreshToken: string, userId: string): Promise<void> {
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
    });
    if (row && row.userId === userId) await this.revokeFamily(row.familyId);
  }

  async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAll(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
