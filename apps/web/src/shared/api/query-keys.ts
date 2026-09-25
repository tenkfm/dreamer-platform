import type { LibraryCategory } from '@dreamer/shared/web';

/** One registry for every cache key, so invalidation is never guesswork. */
export const queryKeys = {
  session: ['session'] as const,
  profile: ['profile'] as const,
  dreams: ['dreams'] as const,
  dream: (id: string) => ['dreams', id] as const,
  analysis: (draftId: string) => ['analysis', draftId] as const,
  symbols: (query: string, category: LibraryCategory | undefined) =>
    ['library', 'symbols', query, category ?? 'all'] as const,
  symbol: (id: string) => ['library', 'symbol', id] as const,
  plans: ['billing', 'plans'] as const,
  subscription: ['billing', 'subscription'] as const,
  /** Insights are derived from dreams: invalidate them together. */
  insights: ['insights'] as const,
  week: ['insights', 'week'] as const,
  morningInsight: ['insights', 'morning'] as const,
  month: ['insights', 'month'] as const,
};
