import { useMutation } from '@tanstack/react-query';
import type { DreamDetails } from '@dreamer/shared/web';
import { useGateways } from '@/data';
import { dreamDraftStore } from '@/entities/dream';
import { track } from '@/shared/lib/analytics';

/** Sends the recorded dream with its details (or none) for interpretation. */
export function useSubmitDream() {
  const { dreams } = useGateways();
  return useMutation({
    mutationFn: async (details: DreamDetails | null) => {
      const { transcript, recordingId } = dreamDraftStore.get();
      const { draftId } = await dreams.createDraft({
        transcript,
        recordingId: recordingId ?? undefined,
        details,
      });
      track('details_submitted', { skipped: details === null });
      dreamDraftStore.reset();
      return draftId;
    },
  });
}
