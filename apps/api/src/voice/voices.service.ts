import { createHash } from 'node:crypto';
import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import type { VoiceList } from '@dreamer/shared';
import { AiUsageService } from '../ai/ai-usage.service';
import { QueueService } from '../queue/queue.service';
import { OBJECT_STORAGE, type ObjectStorage } from '../storage/object-storage';
import { ElevenLabsClient } from './elevenlabs.client';
import { TtsService } from './tts.service';
import { DEFAULT_VOICE, VOICES, type CatalogVoice } from './voices';

/** What every voice reads on the Voice screen: one line in the product's tone. */
export const PREVIEW_TEXT =
  'Last night you dreamed of a house with endless stairs. Maybe part of you is still climbing toward something you cannot see yet.';
const PREVIEW_PREFIX = 'voices/previews/';
/** A storage listing is reused this long: previews change only on a deploy. */
const LIST_TTL_MS = 5 * 60_000;

/**
 * The Voice screen: the catalog (voices.ts) with a preview of each voice.
 * Previews are made by the worker when it starts - each voice reading
 * PREVIEW_TEXT with the current model - and stored under a key that hashes the
 * voice, model and text, so a new voice, model or line makes new ones and
 * nothing is voiced twice. Until a preview exists its `previewUrl` is null.
 */
@Injectable()
export class VoicesService implements OnApplicationBootstrap {
  private readonly logger = new Logger(VoicesService.name);
  private listing: { at: number; keys: Set<string> } | null = null;

  constructor(
    private readonly elevenLabs: ElevenLabsClient,
    private readonly tts: TtsService,
    private readonly usage: AiUsageService,
    private readonly queue: QueueService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  previewKey(voice: CatalogVoice): string {
    const hash = createHash('sha256')
      .update(`${voice.elevenLabsId}|${this.elevenLabs.model}|${PREVIEW_TEXT}`)
      .digest('hex')
      .slice(0, 12);
    return `${PREVIEW_PREFIX}${voice.id}-${hash}.mp3`;
  }

  private async stored(): Promise<Set<string>> {
    if (this.listing && Date.now() - this.listing.at < LIST_TTL_MS) return this.listing.keys;
    const keys = new Set(await this.storage.list(PREVIEW_PREFIX));
    this.listing = { at: Date.now(), keys };
    return keys;
  }

  async list(): Promise<VoiceList> {
    const stored = await this.stored();
    return {
      items: await Promise.all(
        VOICES.map(async (voice) => {
          const key = this.previewKey(voice);
          return {
            id: voice.id,
            name: voice.name,
            gender: voice.gender,
            accent: voice.accent,
            description: voice.description,
            previewUrl: stored.has(key) ? await this.storage.url(key) : null,
            isDefault: voice.id === DEFAULT_VOICE,
          };
        }),
      ),
      defaultVoiceId: DEFAULT_VOICE,
    };
  }

  /** The worker makes the missing previews in the background; the API never calls ElevenLabs. */
  onApplicationBootstrap(): void {
    if (!this.queue.runsWorkers || !this.elevenLabs.configured || !this.tts.available) return;
    void this.makePreviews().catch((error: Error) =>
      this.logger.warn(`Voice previews stopped: ${error.message}`),
    );
  }

  /** Voices each missing preview, drops a voice's outdated ones; returns how many it made. */
  async makePreviews(): Promise<number> {
    const existing = new Set(await this.storage.list(PREVIEW_PREFIX));
    let made = 0;
    for (const voice of VOICES) {
      const key = this.previewKey(voice);
      if (!existing.has(key)) {
        const started = Date.now();
        try {
          const { audio } = await this.elevenLabs.synthesize(PREVIEW_TEXT, voice.elevenLabsId);
          await this.storage.put(key, audio, 'audio/mpeg');
          made++;
          await this.bill(started, true);
        } catch (error) {
          await this.bill(started, false);
          this.logger.warn(`Preview of voice ${voice.id} failed: ${(error as Error).message}`);
          continue;
        }
      }
      for (const old of existing)
        if (old.startsWith(`${PREVIEW_PREFIX}${voice.id}-`) && old !== key)
          await this.storage.delete(old);
    }
    // Voices taken out of the catalog take their previews with them.
    const ids = new Set(VOICES.map((v) => v.id));
    for (const old of existing) {
      const id = old.slice(PREVIEW_PREFIX.length).replace(/-[0-9a-f]{12}\.mp3$/, '');
      if (!ids.has(id)) await this.storage.delete(old);
    }
    if (made > 0) this.logger.log(`Voice previews: ${made} made`);
    this.listing = null;
    return made;
  }

  private bill(started: number, success: boolean) {
    return this.usage.record({
      kind: 'tts',
      provider: 'elevenlabs',
      model: this.elevenLabs.model,
      usage: { inputTokens: null, outputTokens: null, credits: null },
      latencyMs: Date.now() - started,
      success,
      errorCode: success ? null : 'elevenlabs_failed',
    });
  }
}
