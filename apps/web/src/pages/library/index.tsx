import type { LibraryCategory } from '@dreamer/shared/web';
import { useSymbols } from '@/entities/symbol';
import { LibraryFilters, useLibraryFilters } from '@/features/library-search';
import { Enter, Screen, ScreenHeader, SectionHeader, SkyTitle } from '@/shared/ui';
import { SymbolGrid } from '@/widgets/symbol-grid';

const HEADINGS: Record<LibraryCategory, string> = {
  POPULAR: 'Most searched dreams',
  LOVE: 'Love',
  FEAR: 'Fear',
  ANIMALS: 'Animals',
  PLACES: 'Places',
  PEOPLE: 'People',
};

/** 13 Library - search the dream-symbol library. */
export function LibraryPage() {
  const filters = useLibraryFilters();
  const {
    data: symbols,
    isPending,
    isPlaceholderData,
  } = useSymbols(filters.debouncedQuery, filters.category);
  const heading = filters.debouncedQuery ? 'Results' : HEADINGS[filters.category];

  return (
    <Screen className="pb-tabbar">
      <ScreenHeader center={<SkyTitle>Library</SkyTitle>} />
      <div className="mt-10 px-screen">
        <LibraryFilters
          query={filters.query}
          category={filters.category}
          onQueryChange={filters.setQuery}
          onCategoryChange={filters.setCategory}
        />
        <Enter delay={0.4}>
          <SectionHeader title={heading} className="mb-3 mt-3.5" />
        </Enter>
        <div className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <SymbolGrid symbols={symbols} loading={isPending} query={filters.debouncedQuery} />
        </div>
      </div>
    </Screen>
  );
}
