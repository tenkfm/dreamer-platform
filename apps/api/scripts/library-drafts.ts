import 'reflect-metadata';
import { resolve } from 'node:path';
import {
  GlyphSchema,
  KbSymbolSchema,
  LIBRARY_CONTENT,
  LibraryCategorySchema,
  LibraryLensesSchema,
} from '@dreamer/shared';
import { z } from 'zod';
import { LlmService } from '../src/ai/llm/llm.service';
import { PromptService } from '../src/ai/prompts/prompt.service';
import { describeTradition } from '../src/knowledge/tradition';
import { arg, bootContext, stamp, writeReport } from './eval/common';
import { KB_DIR, readJsonl } from './kb/common';

/**
 * BE-07.1: first drafts of new library symbols from the LLM.
 *
 *   pnpm --filter @dreamer/api library:drafts --titles="Rain,Snow,A tunnel"
 *
 * Writes eval/reports/library-drafts-<time>.json (git-ignored). A person
 * proofreads them and copies the good ones into
 * packages/shared/src/api/library-content-*.ts - nothing reaches the
 * database or the app without that step. Prompt v2 (default) grounds the
 * Dream book and Spiritual lenses in the symbol's dictionary entry
 * (kb/symbols.jsonl), the sources its page lists under them.
 */
const DraftSchema = z.object({
  meaning: z.string(),
  description: z.string(),
  question: z.string(),
  lenses: LibraryLensesSchema,
  synonyms: z.array(z.string()).max(8),
  icon: GlyphSchema,
  categories: z.array(LibraryCategorySchema).min(1),
  related: z.array(z.string()).optional(),
});

/** "A mirror", "mirrors" and "mirror" name the same image. */
const sing = (text: string) =>
  text
    .toLowerCase()
    .trim()
    .replace(/^(a|an|the) /, '')
    .replace(/(?<!s)s$/, '');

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

  const version = arg('prompt') ?? 'v2';
  const dictionary = readJsonl<unknown>(resolve(KB_DIR, 'symbols.jsonl')).flatMap((row) => {
    const parsed = KbSymbolSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
  const library = LIBRARY_CONTENT.map((s) => `${s.slug}: ${s.title}`).join('\n');
  const known = new Set(LIBRARY_CONTENT.map((s) => s.slug));

  const drafts = [];
  for (const title of titles) {
    const entry =
      dictionary.find((e) => sing(e.title) === sing(title)) ??
      dictionary.find((e) => e.synonyms.some((n) => sing(n) === sing(title)));
    const { value } = await llm.structured(
      prompts.render(
        'library-symbol',
        { title, tradition: describeTradition(entry ? [entry] : []), library },
        version,
      ),
      DraftSchema,
      'library_symbol',
      { kind: 'library' },
    );
    const related = (value.related ?? []).filter((r) => known.has(r)).slice(0, 4);
    drafts.push({
      slug: slugOf(title),
      title,
      popularity: 30,
      ...value,
      categories: [...new Set(value.categories)],
      related,
      dictionary: entry?.slug ?? null,
    });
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
