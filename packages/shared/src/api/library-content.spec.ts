import { describe, expect, it } from 'vitest';
import { LIBRARY_SYMBOLS } from '../web/library';
import { GLYPHS, LIBRARY_CATEGORIES } from './enums';
import { LIBRARY_CONTENT } from './library-content';

const words = (text: string) => text.trim().split(/\s+/).length;

describe('library content', () => {
  it('has at least 60 symbols with every lens written', () => {
    expect(LIBRARY_CONTENT.length).toBeGreaterThanOrEqual(60);
    for (const s of LIBRARY_CONTENT) {
      for (const lens of Object.values(s.lenses))
        expect(words(lens), s.slug).toBeGreaterThanOrEqual(12);
      expect(words(s.description), s.slug).toBeGreaterThanOrEqual(15);
      expect(s.question.endsWith('?'), s.slug).toBe(true);
    }
  });

  it('is well formed: slugs, meanings, icons, categories, related links', () => {
    const slugs = new Set(LIBRARY_CONTENT.map((s) => s.slug));
    expect(slugs.size).toBe(LIBRARY_CONTENT.length);
    for (const s of LIBRARY_CONTENT) {
      expect(s.slug).toMatch(/^[a-z0-9-]+$/);
      expect(words(s.meaning), s.slug).toBeLessThanOrEqual(6);
      expect(GLYPHS).toContain(s.icon);
      for (const c of s.categories) expect(LIBRARY_CATEGORIES).toContain(c);
      expect(s.categories.length).toBeGreaterThan(0);
      for (const r of s.related) expect(slugs.has(r), `${s.slug} -> ${r}`).toBe(true);
      expect(s.related).not.toContain(s.slug);
    }
  });

  it('keeps every category shelf stocked', () => {
    for (const c of LIBRARY_CATEGORIES)
      expect(
        LIBRARY_CONTENT.filter((s) => s.categories.includes(c)).length,
        c,
      ).toBeGreaterThanOrEqual(6);
  });

  it('opens Popular on the design’s eight most searched dreams, in its order', () => {
    const popular = LIBRARY_CONTENT.filter((s) => s.categories.includes('popular'))
      .sort((a, b) => b.popularity - a.popularity)
      .slice(0, 8)
      .map((s) => s.title);
    expect(popular).toEqual([
      'Teeth falling out',
      'Falling',
      'Your ex',
      'Being chased',
      'Water',
      'Flying',
      'Snakes',
      'Pregnancy',
    ]);
  });

  it('says exactly what the web demo says for its symbols', () => {
    for (const demo of LIBRARY_SYMBOLS) {
      const entry = LIBRARY_CONTENT.find((s) => s.slug === demo.id);
      expect(entry, demo.id).toBeDefined();
      expect({
        title: entry!.title,
        meaning: entry!.meaning,
        description: entry!.description,
        question: entry!.question,
        categories: entry!.categories.map((c) => c.toUpperCase()).sort(),
      }).toEqual({
        title: demo.title,
        meaning: demo.meaning,
        description: demo.description,
        question: demo.question,
        categories: [...demo.categories].sort(),
      });
    }
  });

  it('is copy the design allows: plain hyphens, never an em dash', () => {
    const text = JSON.stringify(LIBRARY_CONTENT);
    expect(text).not.toMatch(/—/);
  });
});
