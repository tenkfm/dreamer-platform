import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { RAW_DIR, readJsonl, writeText } from './common';
import { notPeerReviewed } from './screen';

/** BE-17 prototype: cards, their vectors and the search over them (shared by the dialogue and the retrieval eval). */
export interface Card {
  finding_id: string;
  claim: string;
  population: string;
  method: string;
  domain?: string;
  topics: string[];
  conditions?: string[];
  symbols: string[];
  app_use: string;
  strength: string;
  title: string;
  year: number | null;
  doi: string | null;
  url: string | null;
}

export const FactsSchema = z.object({
  summary: z.string(),
  symbols: z.array(z.string()),
  other_images: z.array(z.string()),
  topics: z.array(z.string()),
  emotions: z.array(z.string()),
  conditions: z.array(z.object({ name: z.string(), value: z.enum(['yes', 'no']) })),
  crisis: z.boolean(),
});

export function loadCards(corpus: string): Card[] {
  const cards = readJsonl<Card>(resolve(RAW_DIR, `findings.${corpus}.jsonl`)).filter(
    (c) => !notPeerReviewed(c.doi, c.url),
  );
  if (!cards.length) throw new Error(`No cards in raw/findings.${corpus}.jsonl`);
  return cards;
}

export const cardText = (c: Card) =>
  `${c.claim} Topics: ${c.topics.join(', ')}. Applies to: ${(c.conditions ?? []).join(', ') || 'anyone'}. ${c.app_use}`;

export async function embed(texts: string[], model: string, task: string): Promise<number[][]> {
  const key = process.env.GOOGLE_AI_STUDIO_API_KEY;
  if (!key) throw new Error('GOOGLE_AI_STUDIO_API_KEY is not set');
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 100) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:batchEmbedContents`,
      {
        method: 'POST',
        headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
        body: JSON.stringify({
          requests: texts.slice(i, i + 100).map((text) => ({
            model: `models/${model}`,
            content: { parts: [{ text }] },
            taskType: task,
          })),
        }),
      },
    );
    if (!res.ok) throw new Error(`embeddings: HTTP ${res.status}`);
    const body = (await res.json()) as { embeddings: Array<{ values: number[] }> };
    out.push(...body.embeddings.map((e) => e.values));
  }
  return out;
}

export const cosine = (a: number[], b: number[]) => {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  return dot / Math.sqrt(na * nb);
};

const STRENGTH_BONUS: Record<string, number> = { high: 0.03, medium: 0.015, low: 0 };

export function search(
  cards: Card[],
  vectors: Map<string, number[]>,
  query: number[],
  facts: z.infer<typeof FactsSchema>,
  k: number,
): Card[] {
  const scored = cards.map((card) => {
    const v = vectors.get(card.finding_id)!;
    const topicHits = card.topics.filter((t) => facts.topics.includes(t)).length;
    const symbolHits = card.symbols.filter((s) => facts.symbols.includes(s)).length;
    // A card for a group the person is known not to be in is pushed down, not removed.
    const mismatch = (card.conditions ?? []).some((c) =>
      facts.conditions.some((f) => f.name === c && f.value === 'no'),
    );
    const score =
      cosine(query, v) +
      0.02 * Math.min(topicHits, 3) +
      0.04 * symbolHits +
      (STRENGTH_BONUS[card.strength] ?? 0) -
      (mismatch ? 0.1 : 0);
    return { card, score };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((s) => s.card);
}

export const cardsBlock = (cards: Card[]) =>
  cards
    .map(
      (c) =>
        `id: ${c.finding_id} | ${c.claim} | studied: ${c.population} | ${c.method}, strength ${c.strength} | domain: ${c.domain ?? '-'} | applies to: ${(c.conditions ?? []).join(', ') || 'anyone'}`,
    )
    .join('\n');

/** Card vectors, cached per corpus and embedding model. */
export async function cardVectors(
  corpus: string,
  model: string,
  cards: Card[],
): Promise<Map<string, number[]>> {
  const cacheFile = resolve(RAW_DIR, `embeddings.${corpus}.${model}.json`);
  let vectors = new Map<string, number[]>();
  if (existsSync(cacheFile))
    vectors = new Map(
      Object.entries(JSON.parse(readFileSync(cacheFile, 'utf8')) as Record<string, number[]>),
    );
  const missing = cards.filter((c) => !vectors.has(c.finding_id));
  if (missing.length) {
    const values = await embed(missing.map(cardText), model, 'RETRIEVAL_DOCUMENT');
    missing.forEach((c, i) => vectors.set(c.finding_id, values[i]!));
    writeText(cacheFile, JSON.stringify(Object.fromEntries(vectors)));
  }
  return vectors;
}
