import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AppleSignInSchema, type AppleSignIn, type AuthTokens } from '@dreamer/shared';
import { Public } from '../common/decorators/public.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AUTH_THROTTLE } from '../common/throttle';
import { AccountsService } from './accounts.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly accounts: AccountsService) {}

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('apple')
  @HttpCode(200)
  signInWithApple(
    @Body(new ZodValidationPipe(AppleSignInSchema)) body: AppleSignIn,
  ): Promise<AuthTokens> {
    return this.accounts.signInWithApple(body);
  }
}
