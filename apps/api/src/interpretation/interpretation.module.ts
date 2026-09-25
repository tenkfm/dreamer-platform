import { Module } from '@nestjs/common';
import { DreamsModule } from '../dreams/dreams.module';
import { InsightsModule } from '../insights/insights.module';
import { InterpretationProcessor } from './interpretation.processor';
import { InterpretationService } from './interpretation.service';

@Module({
  imports: [DreamsModule, InsightsModule],
  providers: [InterpretationService, InterpretationProcessor],
  exports: [InterpretationService],
})
export class InterpretationModule {}
