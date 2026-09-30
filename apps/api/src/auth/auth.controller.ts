import { Body, Controller, HttpCode, Ip, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  AppleSignInSchema,
  GoogleSignInSchema,
  EmailSignInRequestSchema,
  EmailSignInVerifySchema,
  LogoutRequestSchema,
  RefreshRequestSchema,
  type LogoutRequest,
  type RefreshRequest,
  type AppleSignIn,
  type GoogleSignIn,
  type AuthTokens,
  type EmailSent,
  type EmailSignInRequest,
  type EmailSignInVerify,
} from '@dreamer/shared';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AUTH_THROTTLE } from '../common/throttle';
import { AccountsService } from './accounts.service';
import { MagicLinkService } from './magic-link.service';
import { TokenService } from './token.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly accounts: AccountsService,
    private readonly magicLinks: MagicLinkService,
    private readonly tokens: TokenService,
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
  @Post('google')
  @HttpCode(200)
  signInWithGoogle(
    @Body(new ZodValidationPipe(GoogleSignInSchema)) body: GoogleSignIn,
  ): Promise<AuthTokens> {
    return this.accounts.signInWithGoogle(body);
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

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('refresh')
  @HttpCode(200)
  refresh(
    @Body(new ZodValidationPipe(RefreshRequestSchema)) body: RefreshRequest,
  ): Promise<AuthTokens> {
    return this.tokens.rotate(body.refreshToken);
  }

  /** Signs this device out (its refresh token family); without a token, every device. */
  @Post('logout')
  @HttpCode(204)
  async logout(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(LogoutRequestSchema)) body: LogoutRequest,
  ): Promise<void> {
    if (body.refreshToken) await this.tokens.revoke(body.refreshToken, user.id);
    else await this.tokens.revokeAll(user.id);
  }
}
