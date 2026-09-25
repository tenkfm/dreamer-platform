import { useQuery } from '@tanstack/react-query';
import { useGateways } from '@/data';
import { queryKeys } from '@/shared/api/query-keys';

/** The journal, newest first. */
export function useDreams() {
  const { dreams } = useGateways();
  return useQuery({ queryKey: queryKeys.dreams, queryFn: () => dreams.list() });
}

export function useDream(id: string) {
  const { dreams } = useGateways();
  return useQuery({ queryKey: queryKeys.dream(id), queryFn: () => dreams.get(id) });
}
