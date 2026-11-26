import { Module } from '@nestjs/common';
import { KbIndexService } from './kb-index.service';

@Module({
  providers: [KbIndexService],
  exports: [KbIndexService],
})
export class KnowledgeModule {}
