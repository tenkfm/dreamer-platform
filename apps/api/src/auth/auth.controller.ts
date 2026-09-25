import { Body, Controller, HttpCode, Ip, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  AppleSignInSchema,
  EmailSignInRequestSchema,
  EmailSignInVerifySchema,
  type AppleSignIn,
  type AuthTokens,
  type EmailSent,
  type EmailSignInRequest,
  type EmailSignInVerify,
} from '@dreamer/shared';
import { Public } from '../common/decorators/public.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AUTH_THROTTLE } from '../common/throttle';
import { AccountsService } from './accounts.service';
import { MagicLinkService } from './magic-link.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly accounts: AccountsService,
    private readonly magicLinks: MagicLinkService,
  ) {}

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('apple')
  @HttpCode(200)
  signInWithApple(
    @Body(new ZodValidationPipe(AppleSignInSchema)) body: AppleSignIn,
  ): Promise<AuthTokens> {
    return this.accounts.signInWithApple(body);
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('email/request')
  @HttpCode(202)
  async requestEmailLink(
    @Body(new ZodValidationPipe(EmailSignInRequestSchema)) body: EmailSignInRequest,
    @Ip() ip: string,
  ): Promise<EmailSent> {
    await this.magicLinks.request(body.email, ip);
    return { sent: true };
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('email/verify')
  @HttpCode(200)
  verifyEmailLink(
    @Body(new ZodValidationPipe(EmailSignInVerifySchema)) body: EmailSignInVerify,
  ): Promise<AuthTokens> {
    return this.magicLinks.verify(body.token);
  }
}
