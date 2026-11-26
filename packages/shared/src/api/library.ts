import { z } from 'zod';
import { ResearchSourceSchema } from './dreams';
import { page } from './common';
import { GlyphSchema, LibraryCategorySchema } from './enums';

/** A library symbol in each lens - shorter than an interpretation's lenses. */
export const LibraryLensesSchema = z.object({
  psychology: z.string().min(1),
  spiritual: z.string().min(1),
  dreamBook: z.string().min(1),
});
export type LibraryLenses = z.infer<typeof LibraryLensesSchema>;

/** A Library tile. */
export const LibrarySymbolListItemSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string(),
  meaning: z.string(),
  icon: GlyphSchema,
  imageUrl: z.string().url().nullable(),
  categories: z.array(LibraryCategorySchema),
});
export type LibrarySymbolListItem = z.infer<typeof LibrarySymbolListItemSchema>;

/** GET /v1/library/symbols/:slug */
export const LibrarySymbolSchema = LibrarySymbolListItemSchema.extend({
  description: z.string(),
  /** A reflection prompt under the description. */
  question: z.string(),
  /** The symbol read in each lens; the app opens on the user's main one. */
  lenses: LibraryLensesSchema,
  /** Slugs of related symbols, in the order to show them. */
  related: z.array(z.string()),
  /**
   * What studies found about dreams with this image (BE-17.5), numbered to its
   * sources like a reading; null when the knowledge base has nothing about it.
   */
  research: z
    .object({ text: z.string(), sources: z.array(ResearchSourceSchema) })
    .nullable(),
  /** What the Spiritual and Dream book lenses rest on: the old dream book, encyclopedia articles. */
  traditionalSources: z.array(z.object({ title: z.string(), url: z.string() })),
});
export type LibrarySymbol = z.infer<typeof LibrarySymbolSchema>;

/** GET /v1/library/symbols?q&category&cursor */
export const LibraryQuerySchema = z.object({
  q: z.string().trim().min(1).max(60).optional(),
  category: LibraryCategorySchema.optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type LibraryQuery = z.infer<typeof LibraryQuerySchema>;

export const LibrarySymbolListSchema = page(LibrarySymbolListItemSchema);
export type LibrarySymbolList = z.infer<typeof LibrarySymbolListSchema>;
