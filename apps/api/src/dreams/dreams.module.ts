import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { DreamEventsService } from './dream-events.service';
import { DreamsController } from './dreams.controller';
import { DreamsService } from './dreams.service';

@Module({
  imports: [UsersModule],
  controllers: [DreamsController],
  providers: [DreamsService, DreamEventsService],
  exports: [DreamsService, DreamEventsService],
})
export class DreamsModule {}
