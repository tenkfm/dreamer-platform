import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LIMITS, type Dream } from '@dreamer/shared/web';
import { useGateways } from '@/data';
import { queryKeys } from '@/shared/api/query-keys';
import { useDebouncedCallback } from '@/shared/lib/use-debounce';
import { TextArea } from '@/shared/ui';

const SAVE_DELAY_MS = 700;

/** "Your thoughts": private notes on a dream, saved as you type (debounced, flushed on leave). */
export function DreamNotesField({ dream }: { dream: Pick<Dream, 'id' | 'notes'> }) {
  const { dreams } = useGateways();
  const client = useQueryClient();
  const [notes, setNotes] = useState(dream.notes);
  const save = useMutation({
    mutationFn: (value: string) => dreams.updateNotes(dream.id, value),
    onSuccess: (_, value) =>
      client.setQueryData<Dream>(queryKeys.dream(dream.id), (d) =>
        d ? { ...d, notes: value } : d,
      ),
  });
  const saveLater = useDebouncedCallback((value: string) => save.mutate(value), SAVE_DELAY_MS);

  const status = save.isPending
    ? 'Saving…'
    : save.isError
      ? 'Not saved - check your connection'
      : save.isSuccess
        ? 'Saved'
        : '';

  return (
    <label className="flex flex-col gap-2">
      <span className="flex items-baseline justify-between">
        <span className="text-body-strong text-ink">Your thoughts</span>
        <span role="status" className="text-label text-ink-3">
          {status}
        </span>
      </span>
      <TextArea
        rows={3}
        maxLength={LIMITS.notesMaxLength}
        placeholder="Only you can see this"
        value={notes}
        onChange={(event) => {
          setNotes(event.target.value);
          saveLater.call(event.target.value);
        }}
        onBlur={() => saveLater.flush()}
      />
    </label>
  );
}
