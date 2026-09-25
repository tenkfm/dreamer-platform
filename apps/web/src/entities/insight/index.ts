import { useQuery } from '@tanstack/react-query';
import { useGateways } from '@/data';
import { queryKeys } from '@/shared/api/query-keys';

export function useWeekStrip() {
  const { insights } = useGateways();
  return useQuery({ queryKey: queryKeys.week, queryFn: () => insights.week() });
}

export function useMorningInsight() {
  const { insights } = useGateways();
  return useQuery({ queryKey: queryKeys.morningInsight, queryFn: () => insights.morningInsight() });
}

export function useMonthSummary() {
  const { insights } = useGateways();
  return useQuery({ queryKey: queryKeys.month, queryFn: () => insights.month() });
}
