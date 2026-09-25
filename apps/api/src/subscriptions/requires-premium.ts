import { Injectable, SetMetadata, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { AppException } from '../common/errors/app-exception';
import { PremiumService } from './premium.service';

const REQUIRES_PREMIUM = 'requiresPremium';

/** Closes a route to users without the premium entitlement: 402 PREMIUM_REQUIRED. */
export const RequiresPremium = () => SetMetadata(REQUIRES_PREMIUM, true);

/** Global, after JwtAuthGuard (it needs the user); does nothing on routes without the decorator. */
@Injectable()
export class PremiumGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly premium: PremiumService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<boolean>(REQUIRES_PREMIUM, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required) return true;
    const { user } = context.switchToHttp().getRequest<{ user?: AuthUser }>();
    if (!user) throw new AppException('AUTH_REQUIRED', 'Sign in to continue');
    if (!(await this.premium.isPremium(user.id)))
      throw new AppException('PREMIUM_REQUIRED', 'A subscription is required');
    return true;
  }
}
