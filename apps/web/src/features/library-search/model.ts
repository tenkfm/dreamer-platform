import { useSearchParams } from 'react-router-dom';
import { LIBRARY_CATEGORIES, type LibraryCategory } from '@dreamer/shared/web';
import { useDebouncedValue } from '@/shared/lib/use-debounce';

const DEFAULT_CATEGORY: LibraryCategory = 'POPULAR';

function parseCategory(raw: string | null): LibraryCategory {
  const upper = raw?.toUpperCase();
  return (LIBRARY_CATEGORIES as readonly string[]).includes(upper ?? '')
    ? (upper as LibraryCategory)
    : DEFAULT_CATEGORY;
}

/**
 * Library search state lives in the URL (`?q=teeth`, `?category=love`), so a
 * search survives a reload and Back returns to it.
 */
export function useLibraryFilters() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const category = parseCategory(params.get('category'));
  const debouncedQuery = useDebouncedValue(query.trim(), 250);

  const update = (next: { q?: string; category?: LibraryCategory }) =>
    setParams(
      (current) => {
        const merged = new URLSearchParams(current);
        if (next.q !== undefined) {
          if (next.q) merged.set('q', next.q);
          else merged.delete('q');
        }
        if (next.category !== undefined) {
          if (next.category === DEFAULT_CATEGORY) merged.delete('category');
          else merged.set('category', next.category.toLowerCase());
        }
        return merged;
      },
      { replace: true },
    );

  return {
    query,
    debouncedQuery,
    category,
    setQuery: (q: string) => update({ q }),
    setCategory: (c: LibraryCategory) => update({ category: c, q: '' }),
  };
}
