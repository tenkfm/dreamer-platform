import type { LibraryCategory } from '@dreamer/shared/web';
import { Enter, FilterChips, SearchField, type FilterOption } from '@/shared/ui';

const CATEGORY_OPTIONS: FilterOption<LibraryCategory>[] = [
  { value: 'POPULAR', label: 'Popular' },
  { value: 'LOVE', label: 'Love' },
  { value: 'FEAR', label: 'Fear' },
  { value: 'ANIMALS', label: 'Animals' },
  { value: 'PLACES', label: 'Places' },
  { value: 'PEOPLE', label: 'People' },
];

/** Search capsule + category chips of the Library. While searching, no category is highlighted. */
export function LibraryFilters({
  query,
  category,
  onQueryChange,
  onCategoryChange,
}: {
  query: string;
  category: LibraryCategory;
  onQueryChange: (q: string) => void;
  onCategoryChange: (c: LibraryCategory) => void;
}) {
  return (
    <>
      <Enter delay={0.25}>
        <SearchField
          label="Search dream symbols"
          placeholder="Search a symbol, e.g. teeth"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          enterKeyHint="search"
        />
      </Enter>
      <Enter delay={0.35} className="-mx-screen mt-3.5">
        <FilterChips
          label="Categories"
          options={CATEGORY_OPTIONS}
          value={query.trim() ? null : category}
          onChange={onCategoryChange}
          className="px-screen pb-2 pt-0.5"
        />
      </Enter>
    </>
  );
}
