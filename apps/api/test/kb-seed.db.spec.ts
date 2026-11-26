import type { PrismaClient } from '@prisma/client';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { seedKnowledgeBase } from '../src/knowledge/kb-seed';
import { resetDatabase, testPrisma } from './database';

const prisma = testPrisma() as unknown as PrismaClient;

const source = {
  id: 'W1',
  kind: 'paper',
  title: 'Dream Content, Dream Recurrence and Well-Being',
  authors: ['A. Author'],
  year: 1998,
  journal: 'Imagination, Cognition and Personality',
  doi: '10.2190/llxl-d4db-9cp5-brgt',
  url: 'https://doi.org/10.2190/llxl-d4db-9cp5-brgt',
  license: null,
  tier: 'B',
  studyType: 'study',
  sampleSize: 52,
  retrievedAt: '2026-11-26',
};
const finding = {
  id: 'W1-1',
  sourceId: 'W1',
  claim: 'Recurring dreams were associated with lower well-being in young adults.',
  population: '52 young adults aged 18 to 21',
  method: 'diary',
  domain: 'psyche',
  topics: ['recurring'],
  conditions: ['recurring_dream'],
  symbols: [],
  appUse: 'Context for a dream that keeps coming back.',
  strength: 'low',
  check: 'keep',
};

describe('knowledge base seed', () => {
  let dir: string;
  const write = (findings: object[]) => {
    writeFileSync(join(dir, 'sources.jsonl'), JSON.stringify(source) + '\n');
    writeFileSync(
      join(dir, 'findings.jsonl'),
      findings.map((f) => JSON.stringify(f)).join('\n') + '\n',
    );
  };
  beforeEach(async () => {
    await resetDatabase(testPrisma());
    dir = mkdtempSync(join(tmpdir(), 'kb-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('loads sources and findings once, and keeps what a person changed', async () => {
    write([finding]);
    expect(await seedKnowledgeBase(prisma, { dir })).toEqual({
      sources: 1,
      created: 1,
      updated: 0,
      removed: 0,
      symbols: 0,
    });
    expect(await prisma.kbFinding.findUniqueOrThrow({ where: { id: 'W1-1' } })).toMatchObject({
      status: 'verified',
      embedding: [],
      conditions: ['recurring_dream'],
    });

    await prisma.kbFinding.update({
      where: { id: 'W1-1' },
      data: { status: 'hidden', embedding: [0.1, 0.2], embeddingModel: 'm' },
    });
    expect(await seedKnowledgeBase(prisma, { dir })).toEqual({
      sources: 1,
      created: 0,
      updated: 0,
      removed: 0,
      symbols: 0,
    });

    // Overwrite: the text follows the file, a hidden card stays hidden, the vector goes only with a new claim.
    write([{ ...finding, appUse: 'New wording.' }]);
    await seedKnowledgeBase(prisma, { dir, overwrite: true });
    expect(await prisma.kbFinding.findUniqueOrThrow({ where: { id: 'W1-1' } })).toMatchObject({
      appUse: 'New wording.',
      status: 'hidden',
      embedding: [0.1, 0.2],
    });
    write([
      {
        ...finding,
        claim: 'Recurring dreams went with more negative dream content in young adults.',
      },
    ]);
    await seedKnowledgeBase(prisma, { dir, overwrite: true });
    expect(await prisma.kbFinding.findUniqueOrThrow({ where: { id: 'W1-1' } })).toMatchObject({
      embedding: [],
      embeddingModel: null,
    });
  });

  it('removes a finding gone from the file, unless a person reviewed or hid it', async () => {
    const second = {
      ...finding,
      id: 'W1-2',
      claim: 'Recurring dreams were more common under stress in one study.',
    };
    const third = {
      ...finding,
      id: 'W1-3',
      claim: 'Recurring dreams were reported by most adults at some point.',
    };
    write([finding, second, third]);
    await seedKnowledgeBase(prisma, { dir });
    await prisma.kbFinding.update({ where: { id: 'W1-3' }, data: { status: 'reviewed' } });
    write([finding]);
    expect((await seedKnowledgeBase(prisma, { dir })).removed).toBe(1);
    expect((await prisma.kbFinding.findMany({ orderBy: { id: 'asc' } })).map((f) => f.id)).toEqual([
      'W1-1',
      'W1-3',
    ]);
  });

  it('refuses a file that breaks the rules, naming the row only', async () => {
    write([{ ...finding, conditions: ['teeth_grinding'] }]);
    await expect(seedKnowledgeBase(prisma, { dir })).rejects.toThrow(/row 1 does not match/);
    write([{ ...finding, sourceId: 'W404' }]);
    await expect(seedKnowledgeBase(prisma, { dir })).rejects.toThrow(/has no source/);
  });

  it('loads the committed knowledge base', async () => {
    const result = await seedKnowledgeBase(prisma);
    expect(result.created).toBeGreaterThan(2000);
    expect(await prisma.kbFinding.count({ where: { source: { tier: 'A' } } })).toBeGreaterThan(0);
  });
});
