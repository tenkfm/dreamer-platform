import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { TokenService } from '../../auth/token.service';
import { PrismaService } from '../../prisma/prisma.service';
import { IS_PUBLIC } from '../decorators/public.decorator';
import type { AuthUser } from '../decorators/current-user.decorator';
import { AppException } from '../errors/app-exception';

/**
 * Global: every route needs a valid access token unless marked @Public().
 * Closed by default, so a new endpoint cannot ship open by forgetting a guard.
 *
 * Besides the signature, the user must still exist - an access token of a
 * deleted account must not keep working for the rest of its 15 minutes.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const header = request.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token)
      throw new AppException('AUTH_REQUIRED', 'Sign in to continue');

    const userId = await this.tokens.verifyAccess(token);
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new AppException('AUTH_INVALID_TOKEN', 'This account no longer exists');
    request.user = { id: user.id };
    return true;
  }
}
