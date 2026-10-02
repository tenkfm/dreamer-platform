import { VideoModule } from '../video/video.module';
import { Module } from '@nestjs/common';
import { DreamsModule } from '../dreams/dreams.module';
import { AudioController } from './audio.controller';
import { DreamAudioService } from './dream-audio.service';
import { ElevenLabsClient } from './elevenlabs.client';
import { TtsProcessor } from './tts.processor';
import { TtsService } from './tts.service';

@Module({
  imports: [DreamsModule, VideoModule],
  controllers: [AudioController],
  providers: [TtsService, ElevenLabsClient, DreamAudioService, TtsProcessor],
  exports: [TtsService, DreamAudioService],
})
export class VoiceModule {}
