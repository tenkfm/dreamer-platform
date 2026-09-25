import { Injectable } from '@nestjs/common';
import type { WordTiming } from '@dreamer/shared';
import type { KieTaskInfo } from '../ai/kie/kie.client';
import { KieTasksService } from '../ai/kie/kie-tasks.service';
import { AiUsageService } from '../ai/ai-usage.service';
import { AppConfigService } from '../config/app-config.service';
import { ElevenLabsClient, VOICE_SETTINGS } from './elevenlabs.client';
import {
  estimateWordTimings,
  findAlignment,
  mp3DurationSec,
  wordTimingsFromAlignment,
  type CharacterAlignment,
} from './timings';

/** A voiced text, ready to store. */
export interface Voiced {
  audio: Buffer;
  durationSec: number;
  wordTimings: WordTiming[];
  provider: 'kie' | 'elevenlabs' | 'mock';
}

/**
 * Speech for the interpretations: ElevenLabs through kie.ai (an asynchronous
 * task, like the images), and ElevenLabs' own API as the fallback with the
 * same voice. Turns either answer into audio + duration + word timings.
 */
@Injectable()
export class TtsService {
  constructor(
    private readonly kie: KieTasksService,
    private readonly elevenLabs: ElevenLabsClient,
    private readonly usage: AiUsageService,
    private readonly config: AppConfigService,
  ) {}

  get model(): string {
    return this.config.get('KIE_TTS_MODEL');
  }

  /** The voice everything is read in - one brand voice (ELEVENLABS_VOICE_ID). */
  get voice(): string | null {
    return this.config.get('ELEVENLABS_VOICE_ID') || (this.kie.client.mock ? 'mock-voice' : null);
  }

  /** Some voice is available: kie.ai (or its mock) with a voice, or the direct API. */
  get available(): boolean {
    if (!this.config.get('TTS_ENABLED')) return false;
    return (
      (!!this.voice && (this.kie.client.mock || !!this.config.get('KIE_API_KEY'))) ||
      this.elevenLabs.configured
    );
  }

  /** The model of the direct fallback (for its price). */
  get directModel(): string {
    return this.elevenLabs.model;
  }

  get fallbackAvailable(): boolean {
    return this.elevenLabs.configured;
  }

  /** Starts the kie.ai task; the result comes to the `tts` handler. */
  start(text: string, owner: { userId: string; dreamId: string }): Promise<string> {
    return this.kie.start({
      kind: 'tts',
      model: this.model,
      input: { text, voice: this.voice, ...VOICE_SETTINGS, timestamps: true },
      ...owner,
    });
  }

  /** The finished kie.ai task as audio: the file, and timings from its alignment when it has one. */
  async fromTask(text: string, info: KieTaskInfo): Promise<Voiced> {
    const { body } = await this.kie.client.download(info.resultUrls[0]!);
    return this.voiced(
      text,
      body,
      findAlignment(info.result),
      this.kie.client.mock ? 'mock' : 'kie',
    );
  }

  /** The direct ElevenLabs call, billed here (the kie.ai path is billed with its task). */
  async direct(text: string, owner: { userId: string; dreamId: string }): Promise<Voiced> {
    const started = Date.now();
    try {
      const { audio, alignment } = await this.elevenLabs.synthesize(text);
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
