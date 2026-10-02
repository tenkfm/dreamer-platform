import { VideoModule } from '../video/video.module';
import { Module } from '@nestjs/common';
import { InsightsModule } from '../insights/insights.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { UsersModule } from '../users/users.module';
import { DreamEventsService } from './dream-events.service';
import { DreamStreamService } from './dream-stream.service';
import { DreamTextCipher } from './dream-text';
import { DreamsController } from './dreams.controller';
import { DreamsService } from './dreams.service';

@Module({
  imports: [UsersModule, SubscriptionsModule, InsightsModule, VideoModule],
  controllers: [DreamsController],
  providers: [DreamsService, DreamEventsService, DreamStreamService, DreamTextCipher],
  exports: [DreamsService, DreamEventsService, DreamTextCipher],
})
export class DreamsModule {}
