import { Module } from '@nestjs/common';
import { DreamsModule } from '../dreams/dreams.module';
import { BrowserService } from './browser.service';
import { ShareCardController } from './share-card.controller';
import { ShareCardProcessor } from './share-card.processor';
import { ShareCardService } from './share-card.service';

@Module({
  imports: [DreamsModule],
  controllers: [ShareCardController],
  providers: [ShareCardService, ShareCardProcessor, BrowserService],
  // The web interpreter renders its share previews on the same warm browser.
  exports: [BrowserService],
})
export class ShareModule {}
