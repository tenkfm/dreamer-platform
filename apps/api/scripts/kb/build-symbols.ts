import { resolve } from 'node:path';
import { KbSymbolSchema, LIBRARY_CONTENT, type KbSymbol } from '@dreamer/shared';
import { KB_DIR, RAW_DIR, readJsonl, slugOf, writeJsonl } from './common';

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
  /** "Snakes" and "snake", "A mirror" and "mirror" name the same image. */
  const sing = (text: string) =>
    text
      .toLowerCase()
      .trim()
      .replace(/^(a|an|the) /, '')
      .replace(/(?<!s)s$/, '');
  // The same name only ("rat" is Rats): a library name inside a longer one is
  // another image ("fly-paper" is not Flying, "ale-house" is not Old house).
  const librarySlugOf = (names: string[]) =>
    LIBRARY_CONTENT.find((l) =>
      [l.title, ...l.synonyms].some((t) => names.some((n) => sing(t) === sing(n))),
    )?.slug ?? null;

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
  const viewed = new Set<string>();
  // Which entry carries a library symbol's views: named exactly like it first
  // ("snake" for Snakes), a synonym of it only when none is ("serpent").
  const book = readJsonl<BookRow>(resolve(RAW_DIR, 'dream-book.jsonl')).filter(
    (r) => !r.drop && r.symbol,
  );
  const claimant = new Map<string, string>();
  for (const exact of [true, false])
    for (const l of LIBRARY_CONTENT) {
      if (claimant.has(l.slug)) continue;
      const hit = book.find((r) =>
        exact
          ? slugOf(r.symbol!) === l.slug ||
            sing(r.symbol!) === sing(l.title) ||
            sing(r.symbol!) === sing(l.slug.replace(/-/g, ' '))
          : l.synonyms.some((syn) => sing(syn) === sing(r.symbol!)),
      );
      if (hit) claimant.set(l.slug, slugOf(hit.symbol!));
    }
  for (const row of book) {
    if (row.drop || !row.symbol || !row.summary) continue;
    const slug = slugOf(row.symbol);
    if (!slug || out.has(slug)) continue;
    const synonyms = (row.synonyms ?? [])
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);
    // Linked by the entry's own name only - the model's synonyms are too loose
    // ("basin" for water). The library symbol's views go to one entry: the one
    // named like it.
    const libraryMatch = librarySlugOf([row.symbol]);
    const library = libraryMatch ? LIBRARY_CONTENT.find((l) => l.slug === libraryMatch) : undefined;
    const namedLikeLibrary =
      !!library && claimant.get(library.slug) === slug && !viewed.has(library.slug);
    if (namedLikeLibrary) viewed.add(library.slug);
    const view = views.get(slug) ?? (namedLikeLibrary ? views.get(library.slug) : undefined);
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
    if (!view || viewed.has(s.slug) || out.has(s.slug)) continue;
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
