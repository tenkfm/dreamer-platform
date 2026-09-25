import { useQuery } from '@tanstack/react-query';
import type { Session } from '@dreamer/shared/web';
import { useGateways } from '@/data';
import { queryKeys } from '@/shared/api/query-keys';

/** The current session (null = signed out). The API stays the authority and answers 401. */
export function useSession() {
  const { auth } = useGateways();
  return useQuery<Session | null>({
    queryKey: queryKeys.session,
    queryFn: () => auth.session(),
    staleTime: 60_000,
  });
}
