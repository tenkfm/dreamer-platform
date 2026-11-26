import { Module } from '@nestjs/common';
import { KbDialogueService } from './kb-dialogue.service';
import { KbIndexService } from './kb-index.service';

@Module({
  providers: [KbIndexService, KbDialogueService],
  exports: [KbIndexService, KbDialogueService],
})
export class KnowledgeModule {}
