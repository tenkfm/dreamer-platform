import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { LibraryCategory } from '@dreamer/shared/web';
import { useGateways } from '@/data';
import { queryKeys } from '@/shared/api/query-keys';

/** Library search. Keeps the previous grid on screen while the next query loads. */
export function useSymbols(query = '', category?: LibraryCategory) {
  const { library } = useGateways();
  return useQuery({
    queryKey: queryKeys.symbols(query, category),
    queryFn: () => library.symbols(query || undefined, category),
    placeholderData: keepPreviousData,
    staleTime: 10 * 60_000,
  });
}

export function useSymbol(id: string) {
  const { library } = useGateways();
  return useQuery({
    queryKey: queryKeys.symbol(id),
    queryFn: () => library.symbol(id),
    staleTime: 10 * 60_000,
  });
}
