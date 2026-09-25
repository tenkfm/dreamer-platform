import { Module } from '@nestjs/common';
import { ElevenLabsClient } from './elevenlabs.client';
import { TtsService } from './tts.service';

@Module({
  providers: [TtsService, ElevenLabsClient],
  exports: [TtsService],
})
export class VoiceModule {}
