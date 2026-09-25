import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '@/shared/lib/cx';
import { useFocusTrap } from '@/shared/lib/use-focus-trap';
import { usePresence } from './use-presence';

/** The grabber bar at the top of every sheet. */
export function Grabber() {
  return <span aria-hidden className="block h-[5px] w-10 self-center rounded-full bg-line/25" />;
}

/**
 * The sheet surface on its own - pinned to the bottom of the app column, sliding
 * up (docs/05 "sheet"). Used directly by the Details screen, where the sheet is
 * the page rather than an overlay.
 */
export function Sheet({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  label: string;
}) {
  return (
    <section
      aria-label={label}
      className={cx(
        'sheet fixed inset-x-0 bottom-0 z-30 mx-auto flex max-h-[92dvh] w-full max-w-app animate-sheet-up flex-col gap-[18px] overflow-y-auto px-screen pb-[calc(env(safe-area-inset-bottom)+34px)] pt-3',
        className,
      )}
    >
      <Grabber />
      {children}
    </section>
  );
}

const EXIT_MS = 280;
const DRAG_CLOSE_PX = 110;

/**
 * Modal bottom sheet: scrim, focus trap, and three ways out - Esc, a tap on
 * the scrim, or dragging the sheet down by its top.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const { mounted, closing } = usePresence(open, EXIT_MS);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const drag = useRef<{ startY: number; pointerId: number } | null>(null);
  const [offset, setOffset] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOffset(0);
  }

  useFocusTrap(panel, open);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!mounted) return null;

  const onPointerDown = (event: PointerEvent) => {
    drag.current = { startY: event.clientY, pointerId: event.pointerId };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!drag.current) return;
    setOffset(Math.max(0, event.clientY - drag.current.startY));
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    if (offset > DRAG_CLOSE_PX) onClose();
    else setOffset(0);
  };

  return createPortal(
    <div className="fixed inset-0 z-40">
      <div
        aria-hidden
        onClick={onClose}
        className={cx(
          'absolute inset-0 bg-dim/20 transition-opacity duration-300',
          closing ? 'opacity-0' : 'animate-fade-in',
        )}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx(
          'sheet absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] w-full max-w-app flex-col outline-none',
          closing
            ? 'translate-y-full transition-transform duration-300 ease-in'
            : 'animate-sheet-up',
        )}
        style={
          offset && !closing
            ? { transform: `translateY(${offset}px)`, animation: 'none' }
            : undefined
        }
      >
        <div
          className="flex cursor-grab touch-none flex-col gap-4 px-screen pb-2 pt-3"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <Grabber />
          <h2 id={titleId} className="text-title text-ink">
            {title}
          </h2>
        </div>
        <div className="overflow-y-auto px-screen pb-[calc(env(safe-area-inset-bottom)+28px)] pt-2">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
