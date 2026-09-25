import 'reflect-metadata';
import { GlyphSchema, LibraryCategorySchema, LibraryLensesSchema } from '@dreamer/shared';
import { z } from 'zod';
import { LlmService } from '../src/ai/llm/llm.service';
import { PromptService } from '../src/ai/prompts/prompt.service';
import { arg, bootContext, stamp, writeReport } from './eval/common';

/**
 * BE-07.1: first drafts of new library symbols from the LLM.
 *
 *   pnpm --filter @dreamer/api library:drafts --titles="Rain,Snow,A tunnel"
 *
 * Writes eval/reports/library-drafts-<time>.json (git-ignored). A person
 * proofreads them and copies the good ones into
 * packages/shared/src/api/library-content-more.ts - nothing reaches the
 * database or the app without that step.
 */
const DraftSchema = z.object({
  meaning: z.string(),
  description: z.string(),
  question: z.string(),
  lenses: LibraryLensesSchema,
  synonyms: z.array(z.string()).max(8),
  icon: GlyphSchema,
  categories: z.array(LibraryCategorySchema).min(1),
});

const slugOf = (title: string) =>
  title
    .toLowerCase()
    .replace(/^(a|an|the) /, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

async function main(): Promise<void> {
  const titles = (arg('titles') ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  if (!titles.length) throw new Error('Pass --titles="Rain,Snow"');
  const app = await bootContext();
  const llm = app.get(LlmService);
  const prompts = app.get(PromptService);
  if (llm.primary.name === 'mock')
    console.warn('No LLM keys: the mock cannot write library entries.');

  const drafts = [];
  for (const title of titles) {
    const { value } = await llm.structured(
      prompts.render('library-symbol', { title }, 'v1'),
      DraftSchema,
      'library_symbol',
      { kind: 'library' },
    );
    drafts.push({ slug: slugOf(title), title, popularity: 30, related: [], ...value });
    process.stdout.write('.');
  }
  process.stdout.write('\n');
  console.log(
    `Drafts to proofread: ${writeReport(`library-drafts-${stamp()}.json`, JSON.stringify(drafts, null, 2))}`,
  );
  await app.close();
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
