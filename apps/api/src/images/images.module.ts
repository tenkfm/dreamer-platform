import { VideoModule } from '../video/video.module';
import { Module } from '@nestjs/common';
import { DreamsModule } from '../dreams/dreams.module';
import { DreamImageProcessor } from './dream-image.processor';
import { DreamImageService } from './dream-image.service';
import { ImagesController } from './images.controller';

@Module({
  imports: [DreamsModule, VideoModule],
  controllers: [ImagesController],
  providers: [DreamImageService, DreamImageProcessor],
  exports: [DreamImageService],
})
export class ImagesModule {}
