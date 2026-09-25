import { Logger, Module } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { APNS_SENDER, HttpApnsSender, MockApnsSender, type ApnsSender } from './apns.client';
import { DevicesController } from './devices.controller';
import { PushProcessor } from './push.processor';
import { PushService } from './push.service';

/** APNs with the .p8 key when configured; otherwise pushes are only recorded (development). */
export function apnsSender(config: AppConfigService): ApnsSender {
  if (!config.warnIfMissing('Push (APNs)', 'APNS_KEY_ID', 'APNS_PRIVATE_KEY', 'APPLE_TEAM_ID')) {
    if (config.isProduction)
      new Logger('Push').error('APNs is not configured in production - no pushes');
    return new MockApnsSender();
  }
  return new HttpApnsSender({
    keyId: config.get('APNS_KEY_ID'),
    teamId: config.get('APPLE_TEAM_ID'),
    privateKey: config.get('APNS_PRIVATE_KEY'),
    topic: config.get('APPLE_BUNDLE_ID'),
  });
}

@Module({
  controllers: [DevicesController],
  providers: [
    PushService,
    PushProcessor,
    { provide: APNS_SENDER, inject: [AppConfigService], useFactory: apnsSender },
  ],
  exports: [PushService],
})
export class PushModule {}
