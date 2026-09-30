import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AppConfigService } from '../config/app-config.service';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { AccountsService } from './accounts.service';
import { AppleAuthClient } from './apple/apple-auth.client';
import { AppleIdentityVerifier, appleJwksProvider } from './apple/apple-identity.verifier';
import { GoogleIdentityVerifier, googleJwksProvider } from './google/google-identity.verifier';
import { AuthController } from './auth.controller';
import { MagicLinkService } from './magic-link.service';
import { TokenService } from './token.service';
import { UniversalLinksController } from './universal-links.controller';

@Module({
  imports: [
    SubscriptionsModule,
    JwtModule.registerAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        secret: config.get('JWT_SECRET'),
        signOptions: { algorithm: 'HS256', issuer: 'dreamer-api' },
        verifyOptions: { algorithms: ['HS256'], issuer: 'dreamer-api' },
      }),
    }),
  ],
  controllers: [AuthController, UniversalLinksController],
  providers: [
    TokenService,
    AccountsService,
    MagicLinkService,
    AppleIdentityVerifier,
    appleJwksProvider,
    GoogleIdentityVerifier,
    googleJwksProvider,
    AppleAuthClient,
  ],
  exports: [TokenService, AccountsService, AppleAuthClient],
})
export class AuthModule {}
