import 'reflect-metadata';
import { KIE_CLIENT, type KieClient } from '../src/ai/kie/kie.client';
import { percentile } from '../src/ai/eval/eval-report';
import { ElevenLabsClient, VOICE_SETTINGS } from '../src/voice/elevenlabs.client';
import { TtsService } from '../src/voice/tts.service';
import { arg, bootContext, stamp, writeReport } from './eval/common';
import { SEED_DREAMS } from '../prisma/seed-data';

/**
 * BE-15.1: time to a playable voice-over, kie.ai (task + polling) vs
 * ElevenLabs directly, on the seed lens texts (60-90 words, like real ones).
 *
 *   pnpm --filter @dreamer/api measure:tts [--limit=5]
 *
 * Real calls cost money; the console shows timings only.
 */
async function main(): Promise<void> {
  const app = await bootContext();
  const kie = app.get<KieClient>(KIE_CLIENT);
  const tts = app.get(TtsService);
  const direct = app.get(ElevenLabsClient);
  const texts = SEED_DREAMS.map((d) => d.lenses.psychology).slice(0, Number(arg('limit') ?? 5));
  if (kie.mock) console.warn('No KIE_API_KEY: kie.ai is the mock, its numbers mean nothing.');

  const rows: Array<{ path: string; ms: number; ok: boolean }> = [];
  for (const text of texts) {
    let started = Date.now();
    try {
      const taskId = await kie.createTask(
        tts.model,
        { text, voice: tts.voice, ...VOICE_SETTINGS, timestamps: true },
        null,
      );
      let info = await kie.getTask(taskId);
      while (info.state === 'pending' && Date.now() - started < 120_000) {
        await new Promise((r) => setTimeout(r, 500));
        info = await kie.getTask(taskId);
      }
      rows.push({ path: 'kie', ms: Date.now() - started, ok: info.state === 'success' });
    } catch {
      rows.push({ path: 'kie', ms: Date.now() - started, ok: false });
    }
    if (direct.configured) {
      started = Date.now();
      const ok = await direct.synthesize(text).then(
        () => true,
        () => false,
      );
      rows.push({ path: 'elevenlabs', ms: Date.now() - started, ok });
    }
    process.stdout.write('.');
  }
  process.stdout.write('\n');
  const summary = ['kie', 'elevenlabs'].map((path) => {
    const ms = rows.filter((r) => r.path === path && r.ok).map((r) => r.ms);
    return {
      path,
      runs: rows.filter((r) => r.path === path).length,
      ok: ms.length,
      p50: percentile(ms, 50),
      p95: percentile(ms, 95),
    };
  });
  console.table(summary);
  console.log(
    `Report: ${writeReport(`tts-${stamp()}.json`, JSON.stringify({ summary, rows }, null, 2))}`,
  );
  await app.close();
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
