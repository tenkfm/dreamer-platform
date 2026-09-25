import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ANALYSIS_STEP_COUNT } from '@dreamer/shared/web';
import { useGateways } from '@/data';
import { queryKeys } from '@/shared/api/query-keys';

const POLL_MS = 650;

/** Labels of the steps, one per stage of the interpret job. */
export const ANALYSIS_STEPS = [
  'Reading your dream',
  'Finding the key symbols',
  'Connecting with how you felt',
  'Writing your interpretation',
] as const;

/**
 * Polls the interpretation job while it runs. When it is done the journal and
 * the insights are refreshed, so the new dream is already at the top of Journal.
 */
export function useAnalysisProgress(draftId: string) {
  const { dreams } = useGateways();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.analysis(draftId),
    queryFn: () => dreams.analysisStatus(draftId),
    refetchInterval: (q) =>
      q.state.data?.status === 'ANALYZING' || !q.state.data ? POLL_MS : false,
    refetchIntervalInBackground: true,
    staleTime: 0,
    gcTime: 0,
  });

  const status = query.data?.status;
  useEffect(() => {
    if (status !== 'READY') return;
    void client.invalidateQueries({ queryKey: queryKeys.dreams });
    void client.invalidateQueries({ queryKey: queryKeys.insights });
  }, [status, client]);

  return {
    step: Math.min(query.data?.step ?? 0, ANALYSIS_STEP_COUNT),
    ready: status === 'READY',
    failed: status === 'FAILED' || query.isError,
    dreamId: query.data?.dreamId ?? null,
    retry: () => query.refetch(),
  };
}
