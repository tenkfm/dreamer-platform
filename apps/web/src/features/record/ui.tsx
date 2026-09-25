import { useState } from 'react';
import { LIMITS } from '@dreamer/shared/web';
import { formatDuration } from '@/shared/lib/format';
import { BottomSheet, GlassPill, PrimaryButton, TextArea } from '@/shared/ui';
import type { CaptureMode } from './model';

/** "● Recording 0:14" - or why nothing is being recorded. */
export function RecordingPill({ mode, seconds }: { mode: CaptureMode; seconds: number }) {
  const recording = mode === 'live' || mode === 'demo';
  const label =
    mode === 'typed'
      ? 'Typing'
      : mode === 'blocked'
        ? 'Microphone off'
        : mode === 'starting'
          ? 'Starting'
          : 'Recording';
  return (
    <GlassPill className="h-[34px] px-3.5 text-secondary font-medium">
      <span
        aria-hidden
        className={
          recording
            ? 'h-2 w-2 animate-record-dot rounded-full bg-record-dot'
            : 'h-2 w-2 rounded-full bg-line/40'
        }
      />
      <span role="timer" aria-live="off">
        {label}
        {recording && <span className="ml-1.5 tabular-nums">{formatDuration(seconds)}</span>}
      </span>
    </GlassPill>
  );
}

/** Mounted fresh every time the sheet opens, so it starts from what was said so far. */
function TypeForm({
  initialText,
  onSubmit,
}: {
  initialText: string;
  onSubmit: (text: string) => void;
}) {
  const [text, setText] = useState(initialText);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) onSubmit(text);
      }}
    >
      <TextArea
        aria-label="Your dream"
        rows={7}
        maxLength={LIMITS.transcriptMaxLength}
        placeholder="I was back in my grandmother’s house…"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <PrimaryButton type="submit" disabled={!text.trim()}>
        Use this text
      </PrimaryButton>
    </form>
  );
}

/** Keyboard fallback: type the dream instead of (or on top of) telling it. */
export function TypeInsteadSheet({
  open,
  initialText,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initialText: string;
  onClose: () => void;
  onSubmit: (text: string) => void;
}) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Type your dream">
      <TypeForm initialText={initialText} onSubmit={onSubmit} />
    </BottomSheet>
  );
}
