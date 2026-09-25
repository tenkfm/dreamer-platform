import type { SymbolTile as SymbolTileData } from '@dreamer/shared/web';
import { SymbolTile } from '@/entities/symbol';
import { Skeleton } from '@/shared/ui';

/** Two-column grid of library tiles, with loading and empty states. */
export function SymbolGrid({
  symbols,
  loading,
  query,
}: {
  symbols: readonly SymbolTileData[] | undefined;
  loading: boolean;
  query: string;
}) {
  if (!symbols && loading) {
    return (
      <div className="grid grid-cols-2 gap-3" aria-busy>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[158px]" radius={24} />
        ))}
      </div>
    );
  }
  if (!symbols?.length) {
    return (
      <p className="px-4 py-10 text-center text-body text-ink-2" role="status">
        {query
          ? `Nothing found for “${query}”. Try another word, like water or falling.`
          : 'No symbols here yet.'}
      </p>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3">
      {symbols.map((symbol, i) => (
        <SymbolTile key={symbol.id} symbol={symbol} delay={Math.min(0.5 + i * 0.06, 1)} />
      ))}
    </div>
  );
}
