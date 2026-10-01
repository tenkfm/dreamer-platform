import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { CATEGORIES } from './lib/categories';

/**
 * SEO articles: one Markdown file each in src/content/articles, the file name
 * is the URL slug. The frontmatter is checked at build time, so a generated
 * article with a missing or overlong field fails the build instead of shipping.
 */
const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  schema: z.object({
    title: z.string().min(10).max(80),
    /** The meta description and the card text: what a search result shows. */
    description: z.string().min(70).max(170),
    category: z.enum(CATEGORIES.map((c) => c.slug) as [string, ...string[]]),
    /** The search phrase the article is written for. */
    keyword: z.string().min(3),
    published: z.coerce.date(),
    updated: z.coerce.date().optional(),
    /** Key-value questions for the FAQ block and its structured data. */
    faq: z
      .array(z.object({ q: z.string(), a: z.string() }))
      .max(6)
      .default([]),
    /** Studies and books the article leans on. */
    sources: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

export const collections = { articles };
