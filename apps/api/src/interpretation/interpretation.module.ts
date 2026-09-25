import { Module } from '@nestjs/common';
import { DreamsModule } from '../dreams/dreams.module';
import { InterpretationProcessor } from './interpretation.processor';
import { InterpretationService } from './interpretation.service';

@Module({
  imports: [DreamsModule],
  providers: [InterpretationService, InterpretationProcessor],
  exports: [InterpretationService],
})
export class InterpretationModule {}
