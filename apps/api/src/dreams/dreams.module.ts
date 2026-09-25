import { Module } from '@nestjs/common';
import { InsightsModule } from '../insights/insights.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { UsersModule } from '../users/users.module';
import { DreamEventsService } from './dream-events.service';
import { DreamStreamService } from './dream-stream.service';
import { DreamsController } from './dreams.controller';
import { DreamsService } from './dreams.service';

@Module({
  imports: [UsersModule, SubscriptionsModule, InsightsModule],
  controllers: [DreamsController],
  providers: [DreamsService, DreamEventsService, DreamStreamService],
  exports: [DreamsService, DreamEventsService],
})
export class DreamsModule {}
