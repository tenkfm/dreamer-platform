import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AiUsageService, UsageRecord } from '../ai/ai-usage.service';
import { MockKieClient } from '../ai/kie/kie.client';
import type { KieTasksService } from '../ai/kie/kie-tasks.service';
import type { AppConfigService } from '../config/app-config.service';
import { ElevenLabsClient } from './elevenlabs.client';
import { evenAlignment, silentMp3 } from './timings';
import { TtsService } from './tts.service';

const TEXT = 'Flying without fear usually comes when you feel a new sense of freedom.';

describe('TtsService', () => {
  let server: Server;
  let base: string;
  let requests: Array<{ url?: string; key?: string; body: Record<string, unknown> }>;
  let failNext = false;

  beforeAll(async () => {
    requests = [];
    server = createServer((req, res) => {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        requests.push({
          url: req.url,
          key: req.headers['xi-api-key'] as string,
          body: JSON.parse(raw),
        });
        if (failNext) {
          failNext = false;
          res.statusCode = 500;
          return res.end('{}');
        }
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            audio_base64: silentMp3(5).toString('base64'),
            alignment: evenAlignment(TEXT, 5),
          }),
        );
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  function service(env: Record<string, unknown> = {}) {
    const values: Record<string, unknown> = {
      TTS_ENABLED: true,
      KIE_TTS_MODEL: 'elevenlabs/text-to-speech-multilingual-v2',
      ELEVENLABS_BASE_URL: base,
      ELEVENLABS_MODEL: 'eleven_multilingual_v2',
      ELEVENLABS_API_KEY: 'el-key',
      ELEVENLABS_VOICE_ID: 'voice-123',
      KIE_API_KEY: '',
      ...env,
    };
    const config = { get: (k: string) => values[k] ?? '' } as unknown as AppConfigService;
    const client = new MockKieClient();
    const started: Array<Record<string, unknown>> = [];
    const kie = {
      client,
      start: vi.fn(async (task: { input: Record<string, unknown>; model: string }) => {
        started.push(task);
        return client.createTask(task.model, task.input);
      }),
    } as unknown as KieTasksService;
    const records: UsageRecord[] = [];
    const usage = {
      record: vi.fn(async (r: UsageRecord) => (records.push(r), 0.01)),
    } as unknown as AiUsageService;
    return {
      tts: new TtsService(kie, new ElevenLabsClient(config), usage, config),
      started,
      records,
      client,
    };
  }

  it('asks kie.ai for the brand voice with timestamps', async () => {
    const { tts, started } = service();
    await tts.start(TEXT, { userId: 'u', dreamId: 'd' });
    expect(started[0]).toMatchObject({
      kind: 'tts',
      model: 'elevenlabs/text-to-speech-multilingual-v2',
      input: { text: TEXT, voice: 'voice-123', timestamps: true, stability: 0.55 },
      userId: 'u',
      dreamId: 'd',
    });
  });

  it('turns a finished task into audio, duration and word timings', async () => {
    const { tts, client } = service();
    const taskId = await tts.start(TEXT, { userId: 'u', dreamId: 'd' });
    const voiced = await tts.fromTask(TEXT, await client.getTask(taskId));
    expect(voiced.provider).toBe('mock');
    expect(voiced.durationSec).toBeGreaterThan(3);
    expect(voiced.wordTimings.map((w) => w.word)).toEqual(TEXT.split(' '));
    expect(voiced.wordTimings.at(-1)!.endSec).toBeLessThanOrEqual(voiced.durationSec + 0.1);
  });

  it('the direct ElevenLabs API: same voice and model, billed as tts', async () => {
    const { tts, records } = service();
    const voiced = await tts.direct(TEXT, { userId: 'u', dreamId: 'd' });
    expect(requests.at(-1)).toMatchObject({
      url: '/text-to-speech/voice-123/with-timestamps?output_format=mp3_44100_128',
      key: 'el-key',
      body: { text: TEXT, model_id: 'eleven_multilingual_v2' },
    });
    expect(voiced).toMatchObject({ provider: 'elevenlabs' });
    expect(voiced.durationSec).toBeCloseTo(5, 0);
    expect(voiced.wordTimings).toHaveLength(TEXT.split(' ').length);
    expect(records[0]).toMatchObject({ kind: 'tts', provider: 'elevenlabs', success: true });
  });

  it('a failed direct call is billed and thrown', async () => {
    const { tts, records } = service();
    failNext = true;
    await expect(tts.direct(TEXT, { userId: 'u', dreamId: 'd' })).rejects.toThrow(/HTTP 500/);
    expect(records[0]).toMatchObject({ success: false });
  });

  it('knows what is available', () => {
    expect(service().tts.available).toBe(true);
    expect(service({ ELEVENLABS_API_KEY: '' }).tts.fallbackAvailable).toBe(false);
    // The kill switch wins over every configured provider.
    expect(service({ TTS_ENABLED: false }).tts.available).toBe(false);
  });
});
