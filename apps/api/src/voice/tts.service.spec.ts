import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AiUsageService, UsageRecord } from '../ai/ai-usage.service';
import type { AppConfigService } from '../config/app-config.service';
import { ElevenLabsClient } from './elevenlabs.client';
import { evenAlignment, silentMp3 } from './timings';
import { TtsService } from './tts.service';
import { voiceOrDefault } from './voices';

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
      ELEVENLABS_BASE_URL: base,
      ELEVENLABS_MODEL: 'eleven_v4',
      ELEVENLABS_API_KEY: 'el-key',
      ...env,
    };
    const config = {
      get: (k: string) => values[k] ?? '',
      isProduction: values.NODE_ENV === 'production',
    } as unknown as AppConfigService;
    const records: UsageRecord[] = [];
    const usage = {
      record: vi.fn(async (r: UsageRecord) => (records.push(r), 0.01)),
    } as unknown as AiUsageService;
    return { tts: new TtsService(new ElevenLabsClient(config), usage, config), records };
  }

  it('voices through ElevenLabs directly: the given voice and the model, billed as tts', async () => {
    const { tts, records } = service();
    const voiced = await tts.synthesize(TEXT, { userId: 'u', dreamId: 'd' }, 'voice-123');
    expect(requests.at(-1)).toMatchObject({
      url: '/text-to-speech/voice-123/with-timestamps?output_format=mp3_44100_128',
      key: 'el-key',
      body: { text: TEXT, model_id: 'eleven_v4', voice_settings: { stability: 0.55 } },
    });
    expect(voiced).toMatchObject({ provider: 'elevenlabs' });
    expect(voiced.durationSec).toBeCloseTo(5, 0);
    expect(voiced.wordTimings.map((w) => w.word)).toEqual(TEXT.split(' '));
    expect(records[0]).toMatchObject({ kind: 'tts', provider: 'elevenlabs', success: true });
    expect(tts.voiceOf(voiceOrDefault(null))).toBe('G4Wh6MqJNTzYtuAeMqv5');
  });

  it('a failed call is billed and thrown (the queue retries it)', async () => {
    const { tts, records } = service();
    failNext = true;
    await expect(tts.synthesize(TEXT, { userId: 'u', dreamId: 'd' }, 'voice-123')).rejects.toThrow(
      /HTTP 500/,
    );
    expect(records[0]).toMatchObject({ success: false });
  });

  it('without a key: a local stand-in in development, nothing in production', async () => {
    const dev = service({ ELEVENLABS_API_KEY: '' });
    expect(dev.tts.available).toBe(true);
    const voiced = await dev.tts.synthesize(TEXT, { userId: 'u', dreamId: 'd' }, 'voice-123');
    expect(voiced.provider).toBe('mock');
    expect(voiced.wordTimings).toHaveLength(TEXT.split(' ').length);
    expect(dev.records).toEqual([]);

    expect(service({ ELEVENLABS_API_KEY: '', NODE_ENV: 'production' }).tts.available).toBe(false);
    // The kill switch wins over a configured voice.
    expect(service({ TTS_ENABLED: false }).tts.available).toBe(false);
  });
});
