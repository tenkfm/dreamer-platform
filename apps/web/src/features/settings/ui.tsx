import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Lens } from '@dreamer/shared/web';
import { useGateways } from '@/data';
import { LENS_OPTIONS } from '@/entities/lens';
import { BottomSheet, ConfirmDialog, PrimaryButton, RadioCards, TextLinkButton } from '@/shared/ui';

/** Default lens picker - the chosen lens becomes the main interpretation everywhere. */
export function LensPickerSheet({
  open,
  value,
  onClose,
  onChange,
}: {
  open: boolean;
  value: Lens;
  onClose: () => void;
  onChange: (lens: Lens) => void;
}) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Default lens">
      <RadioCards
        label="Default lens"
        options={LENS_OPTIONS}
        value={value}
        onChange={(lens) => {
          onChange(lens);
          onClose();
        }}
      />
    </BottomSheet>
  );
}

/** Mounted fresh on every open, starting from the saved time. */
function ReminderTimeForm({
  value,
  onSave,
  onClose,
}: {
  value: string;
  onSave: (time: string) => void;
  onClose: () => void;
}) {
  const [time, setTime] = useState(value);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (time) onSave(time);
        onClose();
      }}
    >
      <p className="text-body text-ink-2">
        We send a gentle nudge at this time, while the dream is still fresh.
      </p>
      <label className="glass glass-field flex h-14 items-center justify-between rounded-full bg-white/60 px-5">
        <span className="text-body text-ink">Remind me at</span>
        <input
          type="time"
          required
          step={300}
          value={time}
          onChange={(event) => setTime(event.target.value)}
          className="bg-transparent text-body-strong text-ink outline-none"
        />
      </label>
      <PrimaryButton type="submit">Save</PrimaryButton>
    </form>
  );
}

/** Morning reminder time (local time, "07:30"). */
export function ReminderTimeSheet({
  open,
  value,
  onClose,
  onSave,
}: {
  open: boolean;
  value: string;
  onClose: () => void;
  onSave: (time: string) => void;
}) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Reminder time">
      <ReminderTimeForm value={value} onSave={onSave} onClose={onClose} />
    </BottomSheet>
  );
}

/** "Delete account and all dreams" with a confirmation that defaults to Cancel. */
export function DeleteAccountButton({ onDeleted }: { onDeleted: () => void }) {
  const { profile } = useGateways();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const remove = useMutation({
    mutationFn: () => profile.deleteAccount(),
    onSuccess: () => {
      client.clear();
      setOpen(false);
      onDeleted();
    },
  });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="press h-12 rounded-full text-link font-medium text-destructive"
      >
        Delete account and all dreams
      </button>
      <ConfirmDialog
        open={open}
        title="Delete your account?"
        description="Your account and every dream in your journal will be deleted for good. This can’t be undone."
        onCancel={() => setOpen(false)}
        actions={
          <>
            <TextLinkButton onClick={() => setOpen(false)}>Keep my journal</TextLinkButton>
            <button
              type="button"
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
              className="press h-12 rounded-full text-link font-medium text-destructive disabled:opacity-60"
            >
              {remove.isPending ? 'Deleting…' : 'Delete everything'}
            </button>
          </>
        }
      />
    </>
  );
}
