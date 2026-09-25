import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useFocusTrap } from '@/shared/lib/use-focus-trap';

/**
 * Centered confirmation dialog on a glass card (Delete account). The cancel
 * action gets focus first, so Enter never confirms something destructive by accident.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  onCancel,
  actions,
}: {
  open: boolean;
  title: string;
  description: ReactNode;
  onCancel: () => void;
  /** Buttons, cancel first. */
  actions: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useFocusTrap(panel, open);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center px-screen">
      <div aria-hidden onClick={onCancel} className="absolute inset-0 animate-fade-in bg-dim/25" />
      <div
        ref={panel}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="glass-selected relative flex w-full max-w-[360px] animate-enter-up flex-col gap-4 rounded-card-lg p-6 text-center"
      >
        <h2 id={titleId} className="text-title text-ink">
          {title}
        </h2>
        <div id={descriptionId} className="text-body text-ink-2">
          {description}
        </div>
        <div className="mt-2 flex flex-col gap-1">{actions}</div>
      </div>
    </div>,
    document.body,
  );
}
