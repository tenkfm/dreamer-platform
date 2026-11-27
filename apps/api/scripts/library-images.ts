import 'reflect-metadata';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LIBRARY_CONTENT } from '@dreamer/shared';
import sharp from 'sharp';
import { AiUsageService } from '../src/ai/ai-usage.service';
import { KIE_CLIENT, type KieClient } from '../src/ai/kie/kie.client';
import { AppConfigService } from '../src/config/app-config.service';
import { IMAGE_NEGATIVE } from '../src/images/image-style';
import { LIBRARY_IMAGES_DIR } from '../src/library/library-seed';
import { arg, bootContext } from './eval/common';

/**
 * BE-07.1: the 16:9 tile image of library symbols (paid: one image model call each).
 *
 *   KIE_IMAGE_MODEL=gpt-image-2-text-to-image pnpm --filter @dreamer/api library:images [--slugs=rain,snow] [--redo]
 *
 * Every symbol without assets/library/<slug>.webp gets one, from its scene in
 * scripts/library-scenes.json (what is in the frame; the style is shared and
 * fixed here). Written at 1280x720 WebP; the library seed uploads it.
 */
const STYLE =
  'Dreamy, painterly illustration in the Dreamer look: a soft pastel palette, morning light, gentle gradients, light mist, painterly texture. ' +
  'Wide 16:9 composition; the symbol is the clear subject and fills at least a third of the frame, in a setting that fits it. ' +
  'Any people are adults, seen whole or from behind, never a close-up of a face. Frightening things are shown gently, calm rather than scary.';

const SCENES = resolve(__dirname, 'library-scenes.json');
const POLL_MS = 5_000;
const TIMEOUT_MS = 300_000;

function promptOf(scene: string): string {
  return `${STYLE} Scene: ${scene.replace(/\s+/g, ' ').trim()}. No text or lettering of any kind. Avoid: ${IMAGE_NEGATIVE}.`;
}

/** The createTask input of the model, at 16:9 (the dream images' mapping, image-style.ts, is 9:16). */
function inputOf(model: string, prompt: string): Record<string, unknown> {
  if (/gpt-image/i.test(model)) return { prompt, aspect_ratio: '16:9', resolution: '1K' };
  if (/nano-banana/i.test(model)) return { prompt, output_format: 'png', image_size: '16:9' };
  return { prompt, aspect_ratio: '16:9' };
}

async function main(): Promise<void> {
  const scenes = JSON.parse(readFileSync(SCENES, 'utf8')) as Record<string, string>;
  const only = arg('slugs')
    ?.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const redo = process.argv.includes('--redo');
  const slugs = LIBRARY_CONTENT.map((s) => s.slug).filter(
    (slug) =>
      (only ? only.includes(slug) : true) &&
      (redo || !existsSync(resolve(LIBRARY_IMAGES_DIR, `${slug}.webp`))),
  );
  const missing = slugs.filter((slug) => !scenes[slug]);
  if (missing.length) throw new Error(`No scene in library-scenes.json for: ${missing.join(', ')}`);
  console.log(`${slugs.length} tiles to make`);
  if (!slugs.length) return;

  const app = await bootContext();
  const kie = app.get<KieClient>(KIE_CLIENT);
  const usage = app.get(AiUsageService);
  const model = app.get(AppConfigService).get('KIE_IMAGE_MODEL');
  if (kie.mock || !model) throw new Error('Needs KIE_API_KEY and KIE_IMAGE_MODEL.');

  let credits = 0;
  let failed = 0;
  const queue = [...slugs];
  const worker = async () => {
    for (let slug = queue.shift(); slug; slug = queue.shift()) {
      const started = Date.now();
      let spent: number | null = null;
      let ok = false;
      try {
        const taskId = await kie.createTask(model, inputOf(model, promptOf(scenes[slug]!)), null);
        for (;;) {
          if (Date.now() - started > TIMEOUT_MS) throw new Error('timed out');
          await new Promise((r) => setTimeout(r, POLL_MS));
          const task = await kie.getTask(taskId);
          if (task.state === 'pending') continue;
          spent = task.credits ?? null;
          if (task.state === 'fail' || !task.resultUrls[0])
            throw new Error(`failed: ${task.failCode ?? 'no result'}`);
          const { body } = await kie.download(task.resultUrls[0]);
          const webp = await sharp(body)
            .resize(1280, 720, { fit: 'cover' })
            .webp({ quality: 78 })
            .toBuffer();
          writeFileSync(resolve(LIBRARY_IMAGES_DIR, `${slug}.webp`), webp);
          ok = true;
          console.log(
            `${slug}: ${Math.round(webp.length / 1024)} KB, ${task.credits ?? '?'} credits`,
          );
          break;
        }
      } catch (error) {
        failed++;
        console.log(`${slug}: ${(error as Error).message}`);
      } finally {
        credits += spent ?? 0;
        await usage.record({
          kind: 'library',
          provider: 'kie',
          model,
          usage: { inputTokens: null, outputTokens: null, credits: spent },
          latencyMs: Date.now() - started,
          success: ok,
        });
      }
    }
  };
  await Promise.all(Array.from({ length: Number(arg('concurrency') ?? 4) }, worker));
  console.log(`done: ${slugs.length - failed} written, ${failed} failed, ${credits} credits`);
  await app.close();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
