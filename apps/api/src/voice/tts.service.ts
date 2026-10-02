import { Injectable } from '@nestjs/common';
import type { WordTiming } from '@dreamer/shared';
import { AiUsageService } from '../ai/ai-usage.service';
import { AppConfigService } from '../config/app-config.service';
import { ElevenLabsClient } from './elevenlabs.client';
import type { CatalogVoice } from './voices';
import {
  estimateWordTimings,
  evenAlignment,
  mp3DurationSec,
  silentMp3,
  wordTimingsFromAlignment,
  type CharacterAlignment,
} from './timings';

/** A voiced text, ready to store. */
export interface Voiced {
  audio: Buffer;
  durationSec: number;
  wordTimings: WordTiming[];
  provider: 'elevenlabs' | 'mock';
}

/**
 * Speech for the interpretations: ElevenLabs' own API, always - a product
 * decision (2026-09-25): the voice does not go through kie.ai. Synchronous and
 * called from the `tts` queue only, never from an HTTP request. Without a key
 * outside production a local stand-in speaks (silence with even timings), so
 * development and tests run the whole flow.
 */
@Injectable()
export class TtsService {
  constructor(
    private readonly elevenLabs: ElevenLabsClient,
    private readonly usage: AiUsageService,
    private readonly config: AppConfigService,
  ) {}

  private get mock(): boolean {
    return !this.elevenLabs.configured && !this.config.isProduction;
  }

  get model(): string {
    return this.mock ? 'mock-voice' : this.elevenLabs.model;
  }

  /** The provider voice a catalog voice is read with ("mock-voice" for the local stand-in). */
  voiceOf(voice: CatalogVoice): string {
    return this.mock ? 'mock-voice' : voice.elevenLabsId;
  }

  /** A voice exists: ElevenLabs configured, or the local stand-in. */
  get available(): boolean {
    return this.config.get('TTS_ENABLED') && (this.elevenLabs.configured || this.mock);
  }

  /**
   * Voices `text` in `voiceId` (from `voiceOf`), billing the call (failed ones
   * too) to the owner in `ai_usage`.
   */
  async synthesize(
    text: string,
    owner: { userId: string; dreamId: string },
    voiceId: string,
  ): Promise<Voiced> {
    if (this.mock) {
      const seconds = Math.max(2, text.split(/\s+/).length / 2.6);
      return this.voiced(text, silentMp3(seconds), evenAlignment(text, seconds), 'mock');
    }
    const started = Date.now();
    try {
      const { audio, alignment } = await this.elevenLabs.synthesize(text, voiceId);
      await this.bill(owner, started, true);
      return this.voiced(text, audio, alignment, 'elevenlabs');
    } catch (error) {
      await this.bill(owner, started, false);
      throw error;
    }
  }

  private bill(owner: { userId: string; dreamId: string }, started: number, success: boolean) {
    return this.usage.record({
      kind: 'tts',
      ...owner,
      provider: 'elevenlabs',
      model: this.elevenLabs.model,
      // ElevenLabs bills characters; AI_PRICES.perCall carries the price of a lens-length text.
      usage: { inputTokens: null, outputTokens: null, credits: null },
      latencyMs: Date.now() - started,
      success,
      errorCode: success ? null : 'elevenlabs_failed',
    });
  }

  private voiced(
    text: string,
    audio: Buffer,
    alignment: CharacterAlignment | null,
    provider: Voiced['provider'],
  ): Voiced {
    const fromAlignment = alignment ? wordTimingsFromAlignment(alignment) : [];
    const durationSec =
      mp3DurationSec(audio) ?? fromAlignment.at(-1)?.endSec ?? text.split(/\s+/).length / 2.6;
    return {
      audio,
      durationSec,
      wordTimings: fromAlignment.length ? fromAlignment : estimateWordTimings(text, durationSec),
      provider,
    };
  }
}
