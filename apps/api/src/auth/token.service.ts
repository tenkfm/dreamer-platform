import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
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
 * - refresh: an opaque random token, 60 days, stored only as a hash. Every use
 *   rotates it; the used one is revoked. Presenting a revoked token means it
 *   was copied - the whole family (every descendant of that sign-in) is revoked
 *   and the device has to sign in again.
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
    return (await this.createPair(userId, isNew, familyId)).tokens;
  }

  private async createPair(
    userId: string,
    isNew: boolean,
    familyId: string,
  ): Promise<{ tokens: AuthTokens; refreshId: string }> {
    const now = Date.now();
    const accessTtl = durationMs(this.config.get('JWT_ACCESS_TTL'));
    const refreshTtl = durationMs(this.config.get('JWT_REFRESH_TTL'));
    const refreshToken = randomToken(32);
    const refreshExpiresAt = new Date(now + refreshTtl);

    const row = await this.prisma.refreshToken.create({
      data: { userId, familyId, tokenHash: sha256(refreshToken), expiresAt: refreshExpiresAt },
    });
    const accessToken = await this.jwt.signAsync(
      { sub: userId, typ: 'access' } satisfies AccessClaims,
      {
        expiresIn: Math.floor(accessTtl / 1000),
      },
    );
    return {
      refreshId: row.id,
      tokens: {
        accessToken,
        accessExpiresAt: new Date(now + accessTtl).toISOString(),
        refreshToken,
        refreshExpiresAt: refreshExpiresAt.toISOString(),
        user: { id: userId, isNew },
      },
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
   * conditional update, so two concurrent refreshes cannot both succeed - the
   * loser sees a revoked token and is treated as reuse.
   */
  async rotate(refreshToken: string): Promise<AuthTokens> {
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
    });
    if (!row) throw new AppException('AUTH_INVALID_TOKEN', 'Unknown refresh token');
    if (row.revokedAt) {
      await this.revokeFamily(row.familyId);
      throw new AppException('AUTH_INVALID_TOKEN', 'Refresh token reused - signed out for safety');
    }
    if (row.expiresAt <= new Date())
      throw new AppException('AUTH_INVALID_TOKEN', 'Refresh token expired, sign in again');

    const claimed = await this.prisma.refreshToken.updateMany({
      where: { id: row.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (claimed.count === 0) {
      await this.revokeFamily(row.familyId);
      throw new AppException('AUTH_INVALID_TOKEN', 'Refresh token reused - signed out for safety');
    }
    const { tokens, refreshId } = await this.createPair(row.userId, false, row.familyId);
    await this.prisma.refreshToken.update({
      where: { id: row.id },
      data: { replacedById: refreshId },
    });
    return tokens;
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
