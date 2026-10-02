import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { isAlignment, type CharacterAlignment } from './timings';

/** Settings for every voice: calm, steady, a touch slower than conversation. */
export const VOICE_SETTINGS = { stability: 0.55, similarity_boost: 0.75, speed: 0.95 } as const;

/**
 * ElevenLabs' own API - the only voice (kie.ai is not used for speech).
 * Synchronous: `/with-timestamps` answers the audio and its character
 * alignment in one response.
 */
@Injectable()
export class ElevenLabsClient {
  constructor(private readonly config: AppConfigService) {}

  get model(): string {
    return this.config.get('ELEVENLABS_MODEL');
  }

  get configured(): boolean {
    return !!this.config.get('ELEVENLABS_API_KEY');
  }

  /** `voiceId`: an ElevenLabs voice of the account (src/voice/voices.ts). */
  async synthesize(
    text: string,
    voiceId: string,
  ): Promise<{ audio: Buffer; alignment: CharacterAlignment | null }> {
    const voice = encodeURIComponent(voiceId);
    const res = await fetch(
      `${this.config.get('ELEVENLABS_BASE_URL').replace(/\/$/, '')}/text-to-speech/${voice}/with-timestamps?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': this.config.get('ELEVENLABS_API_KEY'),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          model_id: this.model,
          voice_settings: VOICE_SETTINGS,
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );
    if (!res.ok) throw new Error(`ElevenLabs HTTP ${res.status}`);
    const body = (await res.json()) as { audio_base64?: string; alignment?: unknown };
    if (!body.audio_base64) throw new Error('ElevenLabs returned no audio');
    return {
      audio: Buffer.from(body.audio_base64, 'base64'),
      alignment: isAlignment(body.alignment) ? body.alignment : null,
    };
  }
}
