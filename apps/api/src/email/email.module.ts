import { Global, Logger, Module } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { EMAIL_TRANSPORT, OutboxTransport, ResendTransport } from './email.transport';

@Global()
@Module({
  providers: [
    {
      provide: EMAIL_TRANSPORT,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => {
        if (config.warnIfMissing('Email (Resend)', 'RESEND_API_KEY', 'RESEND_FROM_EMAIL')) {
          return new ResendTransport(config.get('RESEND_API_KEY'), config.get('RESEND_FROM_EMAIL'));
        }
        if (config.isProduction)
          new Logger('Email').error('No Resend key in production - emails go nowhere useful');
        return new OutboxTransport();
      },
    },
  ],
  exports: [EMAIL_TRANSPORT],
})
export class EmailModule {}
