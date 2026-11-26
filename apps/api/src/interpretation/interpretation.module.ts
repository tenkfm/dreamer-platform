import { Module } from '@nestjs/common';
import { DreamsModule } from '../dreams/dreams.module';
import { InsightsModule } from '../insights/insights.module';
import { KnowledgeModule } from '../knowledge/knowledge.module';
import { InterpretationProcessor } from './interpretation.processor';
import { InterpretationService } from './interpretation.service';

@Module({
  imports: [DreamsModule, InsightsModule, KnowledgeModule],
  providers: [InterpretationService, InterpretationProcessor],
  exports: [InterpretationService],
})
export class InterpretationModule {}
