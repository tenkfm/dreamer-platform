import { Injectable, SetMetadata, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthUser } from '../decorators/current-user.decorator';
import { RateLimitService } from './rate-limit.service';

const USER_RATE_LIMIT = 'userRateLimit';

interface UserRateLimitOptions {
  /** Shared by routes that should count together ("dreams:create"). */
  name: string;
  limit: number;
  windowSec: number;
}

/**
 * A budget per signed-in user on a route, in Redis (shared by every API
 * instance). The global throttler counts per IP, which a stolen token on a
 * mobile network or behind a VPN walks around.
 */
export const UserRateLimit = (options: UserRateLimitOptions) =>
  SetMetadata(USER_RATE_LIMIT, options);

/** Global, after JwtAuthGuard (it needs the user); only acts on @UserRateLimit routes. */
@Injectable()
export class UserRateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rateLimit: RateLimitService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.getAllAndOverride<UserRateLimitOptions | undefined>(
      USER_RATE_LIMIT,
      [context.getHandler(), context.getClass()],
    );
    if (!options) return true;
    const { user } = context.switchToHttp().getRequest<{ user?: AuthUser }>();
    if (!user) return true;
    await this.rateLimit.consume(
      `user:${options.name}:${user.id}`,
      options.limit,
      options.windowSec,
    );
    return true;
  }
}
