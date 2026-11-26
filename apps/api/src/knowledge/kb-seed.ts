import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  KbFindingSchema,
  KbSourceSchema,
  KbSymbolSchema,
  type KbFinding,
  type KbSource,
} from '@dreamer/shared';
import { Prisma } from '@prisma/client';
import type { PrismaClient } from '@prisma/client';
import type { z } from 'zod';

/** The committed knowledge base (`pnpm kb:build`); in the image next to dist/ like prompts/. */
export const KB_FILES_DIR = resolve(__dirname, '../../kb');

function readRows<T>(file: string, schema: z.ZodType<T>): T[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim())
    .map((line, i) => {
      const parsed = schema.safeParse(JSON.parse(line));
      // The row number, never the row: a card is ours, but the rule is the same everywhere.
      if (!parsed.success) throw new Error(`${file}: row ${i + 1} does not match the schema`);
      return parsed.data;
    });
}

const findingData = (f: KbFinding) => ({
  claim: f.claim,
  population: f.population,
  method: f.method,
  domain: f.domain,
  topics: f.topics,
  conditions: f.conditions,
  symbols: f.symbols,
  appUse: f.appUse,
  strength: f.strength,
});

const sourceData = (s: KbSource) => ({
  kind: s.kind,
  title: s.title,
  authors: s.authors,
  year: s.year,
  journal: s.journal,
  doi: s.doi,
  url: s.url,
  license: s.license,
  tier: s.tier,
  studyType: s.studyType,
  sampleSize: s.sampleSize,
  citedBy: s.citedBy,
  retrievedAt: new Date(`${s.retrievedAt}T00:00:00Z`),
});

/**
 * Loads the knowledge base (BE-17). Content only, no personal data - like the
 * library seed it may run in production, on Tony's go-ahead. Sources are kept in
 * step with the file. Findings: new ones are created; existing ones are left as
 * they are (a person may have reviewed or hidden them) unless `overwrite`, which
 * rewrites the text but never un-hides a card, and drops the vector only when the
 * claim changed. A finding no longer in the file is removed unless a person reviewed
 * or hid it. Vectors are made by `kb:embed`.
 */
export async function seedKnowledgeBase(
  prisma: PrismaClient,
  { dir = KB_FILES_DIR, overwrite = false }: { dir?: string; overwrite?: boolean } = {},
): Promise<{
  sources: number;
  created: number;
  updated: number;
  removed: number;
  symbols: number;
}> {
  const sources = readRows(resolve(dir, 'sources.jsonl'), KbSourceSchema);
  const findings = readRows(resolve(dir, 'findings.jsonl'), KbFindingSchema);
  const known = new Set(sources.map((s) => s.id));
  const orphan = findings.find((f) => !known.has(f.sourceId));
  if (orphan) throw new Error(`finding ${orphan.id} has no source ${orphan.sourceId}`);

  for (let i = 0; i < sources.length; i += 200)
    await prisma.$transaction(
      sources.slice(i, i + 200).map((s) =>
        prisma.kbSource.upsert({
          where: { id: s.id },
          create: { id: s.id, ...sourceData(s) },
          update: sourceData(s),
        }),
      ),
    );

  const existing = new Map(
    (await prisma.kbFinding.findMany({ select: { id: true, claim: true } })).map((f) => [
      f.id,
      f.claim,
    ]),
  );
  const fresh = findings.filter((f) => !existing.has(f.id));
  await prisma.kbFinding.createMany({
    data: fresh.map((f) => ({ id: f.id, sourceId: f.sourceId, ...findingData(f), embedding: [] })),
    skipDuplicates: true,
  });

  let updated = 0;
  if (overwrite) {
    const stale = findings.filter((f) => existing.has(f.id));
    for (let i = 0; i < stale.length; i += 200)
      await prisma.$transaction(
        stale.slice(i, i + 200).map((f) =>
          prisma.kbFinding.update({
            where: { id: f.id },
            data: {
              sourceId: f.sourceId,
              ...findingData(f),
              ...(existing.get(f.id) !== f.claim ? { embedding: [], embeddingModel: null } : {}),
            },
          }),
        ),
      );
    updated = stale.length;
  }
  // Gone from the file (a stricter rule left its paper out): removed, unless a person
  // reviewed or hid it - their judgement stays until they change it.
  const inFile = findings.map((f) => f.id);
  const { count: removed } = await prisma.kbFinding.deleteMany({
    where: { id: { notIn: inFile }, status: 'verified' },
  });
  await prisma.kbSource.deleteMany({
    where: { id: { notIn: [...known] }, findings: { none: {} } },
  });
  // The dictionary has no human edits yet: it follows the file.
  const symbols = readRows(resolve(dir, 'symbols.jsonl'), KbSymbolSchema);
  const json = (value: unknown) =>
    value === null ? Prisma.DbNull : (value as Prisma.InputJsonValue);
  for (let i = 0; i < symbols.length; i += 200)
    await prisma.$transaction(
      symbols.slice(i, i + 200).map((s) => {
        const data = {
          title: s.title,
          synonyms: s.synonyms,
          librarySlug: s.librarySlug,
          dreamBook: json(s.dreamBook),
          spiritual: json(s.spiritual),
          research: json(s.research),
        };
        return prisma.kbSymbol.upsert({
          where: { slug: s.slug },
          create: { slug: s.slug, ...data },
          update: data,
        });
      }),
    );
  if (symbols.length)
    await prisma.kbSymbol.deleteMany({ where: { slug: { notIn: symbols.map((s) => s.slug) } } });
  return {
    sources: sources.length,
    created: fresh.length,
    updated,
    removed,
    symbols: symbols.length,
  };
}
