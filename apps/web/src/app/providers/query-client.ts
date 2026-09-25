import { QueryClient } from '@tanstack/react-query';
import { NotFoundError } from '@/data';
import { ApiError } from '@/shared/api/http-client';

/** Errors that will not fix themselves by asking again. */
function isPermanent(error: unknown): boolean {
  if (error instanceof NotFoundError) return true;
  return (
    error instanceof ApiError && (error.isUnauthorized || error.isNotFound || error.status === 400)
  );
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => !isPermanent(error) && failureCount < 2,
      },
      mutations: { retry: false },
    },
  });
}
