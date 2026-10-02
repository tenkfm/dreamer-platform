import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { DreamVideoProcessor } from './dream-video.processor';
import { DreamVideoService } from './dream-video.service';
import { MusicLibrary } from './music';
import { VideoRenderer } from './video-renderer';

/** The dream video (docs/video.md). */
@Module({
  imports: [UsersModule],
  providers: [DreamVideoService, DreamVideoProcessor, VideoRenderer, MusicLibrary],
  exports: [DreamVideoService],
})
export class VideoModule {}
