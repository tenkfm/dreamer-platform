import 'reflect-metadata';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LIBRARY_CONTENT } from '@dreamer/shared';
import { z } from 'zod';
import { LlmService } from '../../src/ai/llm/llm.service';
import { PromptService } from '../../src/ai/prompts/prompt.service';
import { cardsBlock } from '../../src/knowledge/kb-dialogue.service';
import { KbIndexService } from '../../src/knowledge/kb-index.service';
import { numberCitations } from '../../src/knowledge/citations';
import { bootContext } from '../eval/common';
import { RAW_DIR, arg, getWithRetry, readJsonl, slugOf } from './common';
import { symbolMatchers } from './screen';

/**
 * BE-17.4 / 17.5: the symbol dictionary's Spiritual and research views (paid, run on purpose).
 *
 *   EMBEDDING_MODEL=gemini-embedding-001 GEMINI_FALLBACK_MODEL=gemini-3.6-flash \
 *     pnpm --filter @dreamer/api kb:symbols [--top=300] [--concurrency=4]
 *
 * The symbols: the library's 60, then the dream-book symbols most often named in the
 * papers' abstracts, up to --top. For each: the Spiritual lens from Wikipedia extracts
 * (our words, the articles attributed) and the research view from the finding cards
 * the search finds for "dreams of <symbol>" (cited by id). Appends to raw/symbols.jsonl,
 * resumable by slug. kb:build-symbols makes the committed kb/symbols.jsonl.
 */
const SpiritualSchema = z.object({ text: z.string(), used: z.array(z.string()) });
const PsychologySchema = z.object({ text: z.string() });

interface BookRow {
  heading: string;
  drop: boolean;
  symbol?: string;
}

async function wikipedia(
  symbol: string,
): Promise<Array<{ title: string; url: string; extract: string }>> {
  const search = new URLSearchParams({
    action: 'query',
    list: 'search',
    srsearch: `${symbol} symbolism`,
    srlimit: '2',
    format: 'json',
  });
  const found = (await (
    await getWithRetry(`https://en.wikipedia.org/w/api.php?${search}`)
  ).json()) as {
    query?: { search?: Array<{ title: string }> };
  };
  const titles = (found.query?.search ?? []).map((s) => s.title);
  if (!titles.length) return [];
  const extracts = new URLSearchParams({
    action: 'query',
    prop: 'extracts',
    exintro: '1',
    explaintext: '1',
    exchars: '1800',
    titles: titles.join('|'),
    format: 'json',
  });
  const pages = (await (
    await getWithRetry(`https://en.wikipedia.org/w/api.php?${extracts}`)
  ).json()) as {
    query?: { pages?: Record<string, { title: string; extract?: string }> };
  };
  return Object.values(pages.query?.pages ?? {})
    .filter((p) => p.extract)
    .map((p) => ({
      title: p.title,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
      extract: p.extract!,
    }));
}

async function main(): Promise<void> {
  const top = Number(arg('top') ?? 300);
  const out = resolve(RAW_DIR, 'symbols.jsonl');
  const done = new Set(
    existsSync(out)
      ? readFileSync(out, 'utf8')
          .split('\n')
          .filter(Boolean)
          .map((l) => (JSON.parse(l) as { slug: string }).slug)
      : [],
  );

  // Which symbols: the library first, then dream-book images the research talks about most.
  const book = readJsonl<BookRow>(resolve(RAW_DIR, 'dream-book.jsonl')).filter(
    (r) => !r.drop && r.symbol,
  );
  const abstracts = readJsonl<{ abstract: string | null; title: string | null }>(
    resolve(RAW_DIR, 'papers.screened.jsonl'),
  )
    .map((p) => `${p.title ?? ''} ${p.abstract ?? ''}`.toLowerCase())
    .join('\n');
  const library = symbolMatchers(LIBRARY_CONTENT);
  const inLibrary = (symbol: string) => library.find((m) => m.re.test(symbol.toLowerCase()))?.slug;
  const ranked = [...new Map(book.map((r) => [slugOf(r.symbol!), r.symbol!])).entries()]
    .filter(([slug, symbol]) => slug && !inLibrary(symbol))
    .map(([slug, symbol]) => {
      const word = symbol.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return {
        slug,
        symbol,
        n: (abstracts.match(new RegExp(`\\b${word}s?\\b`, 'g')) ?? []).length,
      };
    })
    .sort((a, b) => b.n - a.n);
  const chosen = [
    ...LIBRARY_CONTENT.map((s) => ({ slug: s.slug, symbol: s.title, library: true })),
    ...ranked
      .slice(0, Math.max(0, top - LIBRARY_CONTENT.length))
      .map((r) => ({ ...r, library: false })),
  ].filter((s) => !done.has(s.slug));
  console.log(`${chosen.length} symbols to go (${done.size} done)`);

  const app = await bootContext();
  const llm = app.get(LlmService);
  const prompts = app.get(PromptService);
  const kb = app.get(KbIndexService);
  if (llm.primary.name === 'mock') throw new Error('No LLM keys in .env.');

  let finished = 0;
  let failed = 0;
  const queue = [...chosen];
  const worker = async () => {
    for (let s = queue.shift(); s; s = queue.shift()) {
      try {
        const articles = await wikipedia(s.symbol);
        const spiritual = articles.length
          ? (
              await llm.structured(
                prompts.render(
                  'kb-spiritual',
                  {
                    symbol: s.symbol,
                    articles: articles.map((a) => `## ${a.title}\n${a.extract}`).join('\n\n'),
                  },
                  'v1',
                ),
                SpiritualSchema,
                'kb_spiritual',
                { kind: 'kb' },
              )
            ).value
          : { text: '', used: [] };
        const cards = await kb.search(
          `Dreams of ${s.symbol}: what research found about dreaming of ${s.symbol}.`,
          { topics: [], symbols: s.library ? [s.slug] : [], known: {} },
          8,
          {},
        );
        const research = cards.length
          ? (
              await llm.structured(
                prompts.render(
                  'kb-symbol-psychology',
                  { symbol: s.symbol, cards: cardsBlock(cards) },
                  'v1',
                ),
                PsychologySchema,
                'kb_symbol_psychology',
                { kind: 'kb' },
              )
            ).value
          : { text: '' };
        // Ids stay in the text here; the build numbers them against the cards it ships.
        const cited = numberCitations([research.text], new Set(cards.map((c) => c.id))).cited;
        appendFileSync(
          out,
          JSON.stringify({
            slug: s.slug,
            symbol: s.symbol,
            library: s.library,
            spiritual: spiritual.text.trim()
              ? {
                  text: spiritual.text.trim(),
                  sources: articles
                    .filter((a) => spiritual.used.includes(a.title))
                    .map(({ title, url }) => ({ title, url })),
                }
              : null,
            psychology: cited.length ? { text: research.text.trim(), findingIds: cited } : null,
          }) + '\n',
        );
      } catch (error) {
        failed++;
        console.error(`\n${s.slug}: ${(error as Error).message}`);
      }
      if (++finished % 25 === 0) console.log(`${finished}/${chosen.length}, ${failed} failed`);
    }
  };
  await Promise.all(Array.from({ length: Number(arg('concurrency') ?? 4) }, worker));
  console.log(`done: ${finished - failed} symbols, ${failed} failed (run again to retry)`);
  await app.close();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
