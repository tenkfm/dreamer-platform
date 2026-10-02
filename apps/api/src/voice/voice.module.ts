import { VideoModule } from '../video/video.module';
import { Module } from '@nestjs/common';
import { DreamsModule } from '../dreams/dreams.module';
import { UsersModule } from '../users/users.module';
import { AudioController } from './audio.controller';
import { DreamAudioService } from './dream-audio.service';
import { ElevenLabsClient } from './elevenlabs.client';
import { TtsProcessor } from './tts.processor';
import { TtsService } from './tts.service';
import { VoicesController } from './voices.controller';
import { VoicesService } from './voices.service';

@Module({
  imports: [DreamsModule, VideoModule, UsersModule],
  controllers: [AudioController, VoicesController],
  providers: [TtsService, ElevenLabsClient, DreamAudioService, TtsProcessor, VoicesService],
  exports: [TtsService, DreamAudioService],
})
export class VoiceModule {}
