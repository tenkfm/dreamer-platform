import { existsSync } from 'node:fs';
import { RAW_DIR, getWithRetry, today, writeJsonl, writeText } from './common';
import { resolve } from 'node:path';

/**
 * BE-17 step 0: public-domain dream books from Project Gutenberg.
 *
 *   pnpm --filter @dreamer/api kb:fetch-books
 *
 * The main site answers scripts with 503, so the files come from the PGLAF mirror.
 * A book is public domain for us only when it is in the US (published before 1931)
 * and in the EU (every author and translator died more than 70 years ago) - the
 * second rule is why "Fortunes and dreams" (Astra Cielo, died 1957) is left out.
 */
interface Book {
  sourceId: string;
  gutenbergId: number;
  title: string;
  author: string;
  /** Publication year, when the edition states it. */
  year: number | null;
  /** Death years of the author and translator; unknown for anonymous 19th-century chapbooks. */
  deaths: Array<number | null>;
  language: 'en' | 'de';
  role: 'dream_book' | 'psychoanalysis';
}

const BOOKS: Book[] = [
  {
    sourceId: 'miller_1901',
    gutenbergId: 926,
    title: "Ten Thousand Dreams Interpreted; Or, What's in a Dream",
    author: 'Gustavus Hindman Miller',
    year: 1901,
    deaths: [1929],
    language: 'en',
    role: 'dream_book',
  },
  {
    sourceId: 'freud_brill_1913',
    gutenbergId: 66048,
    title: 'The Interpretation of Dreams (tr. A. A. Brill)',
    author: 'Sigmund Freud',
    year: 1913,
    deaths: [1939, 1948],
    language: 'en',
    role: 'psychoanalysis',
  },
  {
    sourceId: 'freud_traumdeutung_1900',
    gutenbergId: 40739,
    title: 'Die Traumdeutung',
    author: 'Sigmund Freud',
    year: 1900,
    deaths: [1939],
    language: 'de',
    role: 'psychoanalysis',
  },
  {
    sourceId: 'freud_dream_psychology_1920',
    gutenbergId: 15489,
    title: 'Dream Psychology: Psychoanalysis for Beginners (tr. M. D. Eder)',
    author: 'Sigmund Freud',
    year: 1920,
    deaths: [1939, 1936, 1922],
    language: 'en',
    role: 'psychoanalysis',
  },
  {
    sourceId: 'golden_wheel_dream_book',
    gutenbergId: 60045,
    title: 'The Golden Wheel Dream-Book and Fortune-Teller',
    author: 'Felix Fontaine',
    year: null,
    deaths: [null],
    language: 'en',
    role: 'dream_book',
  },
  {
    sourceId: 'dreams_and_moles_anon',
    gutenbergId: 71045,
    title: 'The Interpretation of Dreams and Moles',
    author: 'Anonymous',
    year: null,
    deaths: [null],
    language: 'en',
    role: 'dream_book',
  },
];

const EU_CUTOFF = new Date().getUTCFullYear() - 71;

async function main(): Promise<void> {
  const sources = [];
  for (const book of BOOKS) {
    const euOk = book.deaths.every((d) => d === null || d <= EU_CUTOFF);
    // Undated chapbooks are 19th-century reprints; Gutenberg lists them as US public domain.
    const usOk = book.year === null || book.year < 1931;
    if (!euOk || !usOk) {
      console.warn(`skip ${book.sourceId}: not public domain in the ${euOk ? 'US' : 'EU'}`);
      continue;
    }
    const file = resolve(RAW_DIR, 'books', `pg${book.gutenbergId}.txt`);
    const url = `https://gutenberg.pglaf.org/cache/epub/${book.gutenbergId}/pg${book.gutenbergId}.txt`;
    if (!existsSync(file)) {
      const res = await getWithRetry(url, { timeoutMs: 180_000 });
      if (!res.ok) throw new Error(`${book.sourceId}: HTTP ${res.status}`);
      const text = await res.text();
      // Gutenberg's own line; the only rights statement in the file.
      if (!/most other parts of the world at no cost/i.test(text.slice(0, 3000)))
        console.warn(`${book.sourceId}: no Gutenberg public-domain header, check by hand`);
      writeText(file, text);
    }
    sources.push({
      source_id: book.sourceId,
      kind: 'dream_book',
      role: book.role,
      title: book.title,
      author: book.author,
      year: book.year,
      language: book.language,
      license: 'public_domain',
      tier: 'A',
      url: `https://www.gutenberg.org/ebooks/${book.gutenbergId}`,
      retrieved_at: today(),
    });
    console.log(`ok ${book.sourceId}`);
  }
  writeJsonl(resolve(RAW_DIR, 'sources.books.jsonl'), sources);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
