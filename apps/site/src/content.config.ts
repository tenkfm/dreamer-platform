import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { CLUSTERS } from './lib/taxonomy';
import { SOURCE_CITES } from './lib/sources';

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

/**
 * SEO articles: src/content/articles/<section>/<slug>.md, served at
 * /<section>/<slug>. The frontmatter is checked at build time; the body rules
 * (length, keyword placement, links) by scripts/check-articles.mjs.
 */
const articles = defineCollection({
  loader: glob({ pattern: '*/*.md', base: './src/content/articles' }),
  schema: z.object({
    /** The H1 and the <title>. */
    title: z.string().min(10).max(60),
    /** Meta description and card text, with the main keyword. */
    description: z.string().min(70).max(155),
    cluster: z.enum(CLUSTERS.map((c) => c.slug) as [string, ...string[]]),
    keyword: z.string().min(3),
    keywords: z.array(z.string()).default([]),
    p1: z.boolean().default(false),
    /** The direct answer under the H1 - the featured-snippet target. */
    shortAnswer: z
      .string()
      .refine((t) => words(t) >= 35 && words(t) <= 65, 'shortAnswer: 40-60 words'),
    /** The contextual CTA placed where the body has <!-- cta -->. */
    contextCta: z.string().min(40).max(320),
    faq: z
      .array(
        z.object({
          q: z.string().min(8),
          a: z.string().refine((t) => words(t) >= 30 && words(t) <= 95, 'faq answer: 40-80 words'),
        }),
      )
      .min(4)
      .max(6),
    sources: z
      .array(z.string().refine((s) => SOURCE_CITES.has(s), 'source not in src/lib/sources.ts'))
      .default([]),
    published: z.coerce.date(),
    updated: z.coerce.date().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { articles };
