import { Module } from '@nestjs/common';
import { DreamImageProcessor } from './dream-image.processor';
import { DreamImageService } from './dream-image.service';

@Module({
  providers: [DreamImageService, DreamImageProcessor],
  exports: [DreamImageService],
})
export class ImagesModule {}
