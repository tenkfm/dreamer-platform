import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  RegisterAttestKeySchema,
  type AttestChallenge,
  type RegisterAttestKey,
} from '@dreamer/shared';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { UserRateLimit } from '../common/rate-limit/user-rate-limit';
import { AppAttestService } from './app-attest.service';

@Controller('attest')
export class AttestController {
  constructor(private readonly attest: AppAttestService) {}

  @Post('challenge')
  @HttpCode(200)
  @UserRateLimit({ name: 'attest:challenge', limit: 10, windowSec: 3600 })
  challenge(@CurrentUser() user: AuthUser): Promise<AttestChallenge> {
    return this.attest.challenge(user.id);
  }

  /** Once per device key (after reinstall, a new key). */
  @Post('keys')
  @HttpCode(204)
  @UserRateLimit({ name: 'attest:keys', limit: 10, windowSec: 3600 })
  register(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(RegisterAttestKeySchema)) body: RegisterAttestKey,
  ): Promise<void> {
    return this.attest.register(user.id, body);
  }
}
