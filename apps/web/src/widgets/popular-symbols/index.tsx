import { Link } from 'react-router-dom';
import { SymbolThumb, useSymbols } from '@/entities/symbol';
import { paths } from '@/shared/config/paths';
import { Enter, SectionHeader } from '@/shared/ui';

/** "Dreamed about today": the most searched symbols as floating thumbnails. */
export function PopularSymbols() {
  const { data: symbols = [] } = useSymbols('', 'POPULAR');
  return (
    <section aria-label="Dreamed about today">
      <Enter delay={0.95} className="px-screen">
        <SectionHeader
          title="Dreamed about today"
          trailing={
            <Link
              to={paths.library}
              viewTransition
              className="text-secondary font-medium text-ink-3 hover:text-ink"
            >
              See all
            </Link>
          }
        />
      </Enter>
      <div className="noscroll mt-[11px] flex gap-2 overflow-x-auto px-screen pb-5 pt-1">
        {symbols.map((symbol, index) => (
          <SymbolThumb key={symbol.id} symbol={symbol} index={index} />
        ))}
      </div>
    </section>
  );
}
