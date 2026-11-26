import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RAW_DIR, writeJsonl } from './common';

/**
 * BE-17 step 0: Miller's dictionary (Gutenberg #926) into one record per heading.
 *
 *   pnpm --filter @dreamer/api kb:parse-miller
 *
 * Headings look like `_Snakes_.[210]` (the bracket is the scan's page marker); the
 * entries end where the book's index of headings starts. Writes raw/miller_entries.jsonl.
 */
const HEADING = /^_([A-Z][^_]{0,60})_\.(?:\[\d+\])?\s*$/;

/** "Snakes" -> "snake", "Zoological Garden" -> "zoological garden". Naive on purpose: a person reviews merges. */
export function normalizeSymbol(heading: string): string {
  const s = heading.toLowerCase().replace(/\s+/g, ' ').trim();
  if (/(ss|us|is)$/.test(s)) return s;
  if (/ies$/.test(s)) return s.replace(/ies$/, 'y');
  if (/(ches|shes|xes|sses)$/.test(s)) return s.replace(/es$/, '');
  if (/[^s]s$/.test(s)) return s.replace(/s$/, '');
  return s;
}

export interface MillerEntry {
  heading: string;
  symbol: string;
  text: string;
  paragraphs: number;
}

export function parseMiller(book: string): MillerEntry[] {
  const start = book.indexOf('*** START OF THE PROJECT GUTENBERG');
  const end = book.indexOf('*** END OF THE PROJECT GUTENBERG');
  const lines = book.slice(start, end).split(/\r?\n/);
  const entries: MillerEntry[] = [];
  let current: { heading: string; lines: string[] } | null = null;
  const flush = () => {
    if (!current) return;
    const text = current.lines
      .join('\n')
      .replace(/\[\d+\]/g, '')
      .split(/\n\s*\n/)
      .map((p) => p.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    if (text.length)
      entries.push({
        heading: current.heading,
        symbol: normalizeSymbol(current.heading),
        text: text.join('\n\n'),
        paragraphs: text.length,
      });
  };
  for (const line of lines) {
    // The index at the back: "INDEX PAGE", then "Abandon. . . . . 41".
    if (/^INDEX PAGE/.test(line) || /^[A-Z][\w' -]*(\. ){3,}/.test(line)) break;
    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      current = { heading: (heading[1] ?? '').trim(), lines: [] };
    } else if (current) current.lines.push(line);
  }
  flush();
  return entries;
}

if (require.main === module) {
  const entries = parseMiller(readFileSync(resolve(RAW_DIR, 'books', 'pg926.txt'), 'utf8'));
  writeJsonl(resolve(RAW_DIR, 'miller_entries.jsonl'), entries);
  console.log(`${entries.length} entries, ${new Set(entries.map((e) => e.symbol)).size} symbols`);
}
