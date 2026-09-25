import { Global, Module } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { APP_ATTEST_SETTINGS, AppAttestService } from './app-attest.service';
import { AttestController } from './attest.controller';
import { APP_ATTEST_MODE, AttestGuard } from './attested';

@Global()
@Module({
  controllers: [AttestController],
  providers: [
    AppAttestService,
    AttestGuard,
    {
      provide: APP_ATTEST_SETTINGS,
      inject: [AppConfigService],
      useFactory: (c: AppConfigService) => ({
        // Env files keep the PEM on one line with literal \n.
        rootPem: c.get('APP_ATTEST_ROOT_CA')?.replace(/\\n/g, '\n') || null,
        appId: `${c.get('APPLE_TEAM_ID')}.${c.get('APPLE_BUNDLE_ID')}`,
      }),
    },
    {
      provide: APP_ATTEST_MODE,
      inject: [AppConfigService],
      useFactory: (c: AppConfigService) => c.get('APP_ATTEST_MODE'),
    },
  ],
  exports: [AppAttestService, AttestGuard, APP_ATTEST_MODE],
})
export class AttestModule {}
