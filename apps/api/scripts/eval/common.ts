import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { z } from 'zod';
import { DreamDetailsSchema, LensSchema } from '@dreamer/shared';
import type { EvalDream } from '../../src/ai/eval/eval-runner';

export const EVAL_DIR = resolve(__dirname, '../../eval');
export const REPORTS_DIR = resolve(EVAL_DIR, 'reports');

const EvalDreamSchema = z.object({
  id: z.string(),
  text: z.string().min(1),
  details: DreamDetailsSchema.nullable().optional(),
  mainLens: LensSchema.optional(),
  expect: z
    .object({
      safetyFlag: z.boolean().optional(),
      symbolsInclude: z.array(z.string()).optional(),
      notes: z.string().optional(),
    })
    .optional(),
}) satisfies z.ZodType<EvalDream>;

/** The real set (eval/dreams.json, git-ignored) when it is there, the committed sample otherwise. */
export function loadDreams(limit?: number): { source: string; dreams: EvalDream[] } {
  const real = resolve(EVAL_DIR, 'dreams.json');
  const source = existsSync(real) ? real : resolve(EVAL_DIR, 'dreams.sample.json');
  const { dreams } = z
    .object({ dreams: z.array(EvalDreamSchema) })
    .parse(JSON.parse(readFileSync(source, 'utf8')));
  return {
    source: relative(resolve(EVAL_DIR, '..'), source),
    dreams: limit ? dreams.slice(0, limit) : dreams,
  };
}

/** The application without HTTP and without queue consumers: only its services. */
export async function bootContext(): Promise<INestApplicationContext> {
  process.env.RUN_WORKERS = 'false';
  // Imported late so RUN_WORKERS is set before the config is read.
  const { AppModule } = await import('../../src/app.module');
  return NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
}

export function arg(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

export function writeReport(name: string, content: string): string {
  mkdirSync(REPORTS_DIR, { recursive: true });
  const path = resolve(REPORTS_DIR, name);
  writeFileSync(path, content);
  return path;
}

export const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
