import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  RECORDING_LIMITS,
  type RecordingUpload,
  type RecordingUploadRequest,
  type Transcript,
} from '@dreamer/shared';
import { AiUsageService } from '../ai/ai-usage.service';
import { KIE_CLIENT, type KieClient, type KieTaskInfo } from '../ai/kie/kie.client';
import { AppException } from '../common/errors/app-exception';
import { RateLimitService } from '../common/rate-limit/rate-limit.service';
import { AppConfigService } from '../config/app-config.service';
import { OBJECT_STORAGE, storageKeys, type ObjectStorage } from '../storage/object-storage';

const EXTENSIONS: Record<RecordingUploadRequest['contentType'], string> = {
  'audio/m4a': 'm4a',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/webm': 'webm',
};

const UPLOAD_TTL_SEC = 10 * 60;
/** How long kie.ai may read the file: enough for the task, not a lasting link. */
const READ_TTL_SEC = 5 * 60;
/** The request waits for the transcript this long at most. */
const TRANSCRIBE_TIMEOUT_MS = 25_000;
const POLL_MS = 400;
/** Anti-abuse: server transcriptions per user and day (on-device STT is the normal path). */
const TRANSCRIPTIONS_PER_DAY = 20;

/** The text of a finished STT task - field names differ between models. */
export function transcriptOf(info: KieTaskInfo): string | null {
  const r = info.result as Record<string, unknown> & { resultObject?: { text?: unknown } };
  for (const candidate of [r.text, r.transcript, r.resultObject?.text])
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  return null;
}

/**
 * The server-side fallback of speech-to-text (on-device recognition is the
 * normal path). The audio is uploaded straight to R2 by a presigned PUT, read
 * by the STT model at kie.ai through a short signed GET, and deleted as soon
 * as the transcript is back - success or not. Audio is never kept.
 */
@Injectable()
export class RecordingsService {
  private readonly logger = new Logger(RecordingsService.name);

  constructor(
    @Inject(KIE_CLIENT) private readonly kie: KieClient,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
    private readonly usage: AiUsageService,
    private readonly rateLimit: RateLimitService,
    private readonly config: AppConfigService,
  ) {}

  private model(): string | null {
    return this.config.get('STT_MODEL') || (this.kie.mock ? 'mock-stt' : null);
  }

  async uploadUrl(userId: string, input: RecordingUploadRequest): Promise<RecordingUpload> {
    await this.rateLimit.consume(`recording-upload:${userId}`, 30, 3600);
    const recordingId = randomUUID();
    const key = storageKeys.recording(userId, recordingId, EXTENSIONS[input.contentType]);
    return {
      recordingId,
      uploadUrl: await this.storage.presignPut(
        key,
        input.contentType,
        UPLOAD_TTL_SEC,
        input.sizeBytes,
      ),
      expiresAt: new Date(Date.now() + UPLOAD_TTL_SEC * 1000).toISOString(),
    };
  }

  async transcribe(userId: string, recordingId: string): Promise<Transcript> {
    const [key] = await this.storage.list(
      `${storageKeys.userPrefix(userId)}recordings/${recordingId}.`,
    );
    if (!key) throw new AppException('NOT_FOUND', 'Recording not found - upload it first');
    try {
      const model = this.model();
      if (!model)
        throw new AppException('PROVIDER_UNAVAILABLE', 'Speech recognition is not configured');
      await this.rateLimit.consume(`stt:${userId}`, TRANSCRIPTIONS_PER_DAY, 86_400);
      const audio = await this.storage.get(key);
      if (!audio || audio.length > RECORDING_LIMITS.maxBytes)
        throw new AppException('VALIDATION_FAILED', 'The recording is too large', {
          issues: [{ path: 'recording', message: `At most ${RECORDING_LIMITS.maxBytes} bytes` }],
        });
      return { recordingId, text: await this.recognize(userId, model, key) };
    } finally {
      // Private audio: gone the moment it has been heard, whatever came of it.
      await this.storage.delete(key);
    }
  }

  private async recognize(userId: string, model: string, key: string): Promise<string> {
    const started = Date.now();
    let info: KieTaskInfo | null = null;
    try {
      const audioUrl = await this.storage.presignGet(key, READ_TTL_SEC);
      const taskId = await this.kie.createTask(
        model,
        { audio_url: audioUrl, language_code: 'en' },
        null,
      );
      info = await this.kie.getTask(taskId);
      while (info.state === 'pending' && Date.now() - started < TRANSCRIBE_TIMEOUT_MS) {
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
        info = await this.kie.getTask(taskId);
      }
    } catch (error) {
      this.logger.warn(`STT failed: ${(error as Error).message}`);
    }
    const text = info?.state === 'success' ? transcriptOf(info) : null;
    await this.usage.record({
      kind: 'stt',
      userId,
      provider: this.kie.mock ? 'mock' : 'kie',
      model,
      usage: { inputTokens: null, outputTokens: null, credits: null },
      latencyMs: Date.now() - started,
      success: text !== null,
      errorCode: text !== null ? null : (info?.failCode ?? info?.state ?? 'error'),
    });
    if (text === null)
      throw new AppException(
        'PROVIDER_UNAVAILABLE',
        'Could not recognize the recording - type the dream instead',
      );
    return text;
  }
}
