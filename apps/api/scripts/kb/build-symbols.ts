import { resolve } from 'node:path';
import { KbSymbolSchema, LIBRARY_CONTENT, type KbSymbol } from '@dreamer/shared';
import { KB_DIR, RAW_DIR, readJsonl, slugOf, writeJsonl } from './common';
import { symbolMatchers } from './screen';

/**
 * BE-17.4 / 17.5: the committed symbol dictionary, kb/symbols.jsonl.
 *
 *   pnpm --filter @dreamer/api kb:build-symbols
 *
 * Every kept dream-book entry (raw/dream-book.jsonl) becomes a symbol; the
 * Spiritual and research views (raw/symbols.jsonl) are added where they were
 * written; the library's 60 get an entry even without a dream-book one. A research
 * view keeps only findings that are in kb/findings.jsonl. Linked to a library
 * symbol when its title or synonyms name it.
 */
interface BookRow {
  heading: string;
  drop: boolean;
  symbol?: string;
  synonyms?: string[];
  variants?: Array<{ condition: string; meaning: string }>;
  summary?: string;
}
interface ViewRow {
  slug: string;
  symbol: string;
  library: boolean;
  spiritual: KbSymbol['spiritual'];
  psychology: { text: string; findingIds: string[] } | null;
}

function main(): void {
  const findings = new Set(
    readJsonl<{ id: string }>(resolve(KB_DIR, 'findings.jsonl')).map((f) => f.id),
  );
  const views = new Map(
    readJsonl<ViewRow>(resolve(RAW_DIR, 'symbols.jsonl')).map((v) => [v.slug, v]),
  );
  const library = symbolMatchers(LIBRARY_CONTENT);
  const librarySlugOf = (names: string[]) =>
    library.find((m) => names.some((n) => m.re.test(n.toLowerCase())))?.slug ?? null;

  const research = (view: ViewRow | undefined): KbSymbol['research'] => {
    if (!view?.psychology) return null;
    const ids = view.psychology.findingIds.filter((id) => findings.has(id));
    if (!ids.length) return null;
    // A citation of a card no longer in the base is removed with its brackets.
    const text = view.psychology.text.replace(/\s*\[([^\]]+)\]/g, (whole, inner: string) =>
      inner.split(/\s*,\s*/).every((id) => findings.has(id)) ? whole : '',
    );
    return { text, findingIds: ids };
  };

  const out = new Map<string, KbSymbol>();
  for (const row of readJsonl<BookRow>(resolve(RAW_DIR, 'dream-book.jsonl'))) {
    if (row.drop || !row.symbol || !row.summary) continue;
    const slug = slugOf(row.symbol);
    if (!slug || out.has(slug)) continue;
    const synonyms = (row.synonyms ?? [])
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);
    const libraryMatch = librarySlugOf([row.symbol, ...synonyms]);
    const view = views.get(libraryMatch ?? slug) ?? views.get(slug);
    const parsed = KbSymbolSchema.safeParse({
      slug,
      title: row.symbol,
      synonyms,
      librarySlug: libraryMatch,
      dreamBook: { summary: row.summary.trim(), variants: (row.variants ?? []).slice(0, 6) },
      spiritual: view?.spiritual ?? null,
      research: research(view),
    });
    if (parsed.success) out.set(slug, parsed.data);
  }
  // Library symbols without a dream-book entry still carry their research and spiritual views.
  for (const s of LIBRARY_CONTENT) {
    const view = views.get(s.slug);
    if (!view || [...out.values()].some((e) => e.librarySlug === s.slug)) continue;
    const parsed = KbSymbolSchema.safeParse({
      slug: s.slug,
      title: s.title,
      synonyms: s.synonyms.slice(0, 5),
      librarySlug: s.slug,
      dreamBook: null,
      spiritual: view.spiritual ?? null,
      research: research(view),
    });
    if (parsed.success) out.set(s.slug, parsed.data);
  }

  const rows = [...out.values()].sort((a, b) => a.slug.localeCompare(b.slug));
  writeJsonl(resolve(KB_DIR, 'symbols.jsonl'), rows);
  const count = (pick: (s: KbSymbol) => unknown) => rows.filter(pick).length;
  console.log(
    `${rows.length} symbols: dream book ${count((s) => s.dreamBook)}, spiritual ${count((s) => s.spiritual)}, research ${count((s) => s.research)}, linked to the library ${count((s) => s.librarySlug)}`,
  );
}

main();
