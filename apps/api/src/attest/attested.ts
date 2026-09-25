import {
  Inject,
  Injectable,
  Logger,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { AppException } from '../common/errors/app-exception';
import { AppAttestService } from './app-attest.service';

const ATTESTED = 'attested';
export const APP_ATTEST_MODE = Symbol('APP_ATTEST_MODE');
export type AppAttestMode = 'off' | 'log' | 'enforce';

/** A costly route: only for requests signed by an attested device key. */
export const Attested = () => SetMetadata(ATTESTED, true);

/**
 * Global, after the JWT guard. `log` verifies and records failures but lets
 * the request through (the first week, to see real devices pass); `enforce`
 * answers 403 ATTESTATION_REQUIRED.
 */
@Injectable()
export class AttestGuard implements CanActivate {
  private readonly logger = new Logger(AttestGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly attest: AppAttestService,
    @Inject(APP_ATTEST_MODE) private readonly mode: AppAttestMode,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.mode === 'off') return true;
    const required = this.reflector.getAllAndOverride<boolean>(ATTESTED, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required) return true;
    const req = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthUser; rawBody?: Buffer }>();
    if (!req.user) return true;
    const result = await this.attest.check(req, req.user.id);
    if (result.ok) return true;
    this.logger.warn(
      `Attestation failed (${this.mode}) for user ${req.user.id} on ${req.method} ${req.route?.path ?? ''}: ${result.reason}`,
    );
    if (this.mode === 'enforce')
      throw new AppException('ATTESTATION_REQUIRED', 'This request must come from the Dreamer app');
    return true;
  }
}
