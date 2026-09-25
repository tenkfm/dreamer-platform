import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Profile, ProfilePatch } from '@dreamer/shared/web';
import { useGateways } from '@/data';
import { queryKeys } from '@/shared/api/query-keys';

export function useProfile(enabled = true) {
  const { profile } = useGateways();
  return useQuery({ queryKey: queryKeys.profile, queryFn: () => profile.get(), enabled });
}

/**
 * Updates the profile optimistically - toggles and pickers in Settings react
 * at once and roll back if the server refuses.
 */
export function useUpdateProfile() {
  const { profile } = useGateways();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: ProfilePatch) => profile.update(patch),
    onMutate: async (patch) => {
      await client.cancelQueries({ queryKey: queryKeys.profile });
      const previous = client.getQueryData<Profile>(queryKeys.profile);
      if (previous) client.setQueryData<Profile>(queryKeys.profile, { ...previous, ...patch });
      return { previous };
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) client.setQueryData(queryKeys.profile, context.previous);
    },
    onSuccess: (saved) => client.setQueryData(queryKeys.profile, saved),
  });
}
