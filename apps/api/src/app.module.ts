import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { defaultThrottle } from './common/throttle';
import { AccountModule } from './account/account.module';
import { AttestGuard } from './attest/attested';
import { AttestModule } from './attest/attest.module';
import { AcquisitionModule } from './acquisition/acquisition.module';
import { AiModule } from './ai/ai.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RateLimitModule } from './common/rate-limit/rate-limit.module';
import { UserRateLimitGuard } from './common/rate-limit/user-rate-limit';
import { AppConfigModule } from './config/app-config.module';
import { AppConfigService } from './config/app-config.service';
import { CryptoModule } from './crypto/crypto.module';
import { DreamsModule } from './dreams/dreams.module';
import { EmailModule } from './email/email.module';
import { ImagesModule } from './images/images.module';
import { InsightsModule } from './insights/insights.module';
import { InterpretationModule } from './interpretation/interpretation.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { ShareModule } from './share/share.module';
import { WebModule } from './web/web.module';
import { StorageModule } from './storage/storage.module';
import { PremiumGuard } from './subscriptions/requires-premium';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { HealthModule } from './health/health.module';
import { LibraryModule } from './library/library.module';
import { KnowledgeModule } from './knowledge/knowledge.module';
import { LoggingModule } from './logging/logging.module';
import { MonitoringModule } from './monitoring/monitoring.module';
import { PrismaModule } from './prisma/prisma.module';
import { PushModule } from './push/push.module';
import { QueueModule } from './queue/queue.module';
import { RecordingsModule } from './recordings/recordings.module';
import { RedisModule } from './redis/redis.module';
import { UsersModule } from './users/users.module';
import { VoiceModule } from './voice/voice.module';

@Module({
  imports: [
    AppConfigModule,
    LoggingModule,
    ThrottlerModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => defaultThrottle(config.get('THROTTLE_PER_MINUTE')),
    }),
    PrismaModule,
    RedisModule,
    QueueModule,
    AnalyticsModule,
    CryptoModule,
    EmailModule,
    StorageModule,
    IntegrationsModule,
    AiModule,
    RateLimitModule,
    AuthModule,
    UsersModule,
    SubscriptionsModule,
    AccountModule,
    DreamsModule,
    InterpretationModule,
    InsightsModule,
    ImagesModule,
    ShareModule,
    WebModule,
    VoiceModule,
    RecordingsModule,
    LibraryModule,
    KnowledgeModule,
    PushModule,
    MonitoringModule,
    AcquisitionModule,
    AttestModule,
    HealthModule,
  ],
  // Order matters: throttle first (cheap, and it protects the guard's own DB lookup).
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // After the JWT guard: they need the user. Each acts only on its decorator's routes.
    { provide: APP_GUARD, useClass: UserRateLimitGuard },
    { provide: APP_GUARD, useExisting: AttestGuard },
    { provide: APP_GUARD, useClass: PremiumGuard },
  ],
})
export class AppModule {}
