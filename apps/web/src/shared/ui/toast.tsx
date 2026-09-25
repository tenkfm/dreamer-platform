import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ToastContext, type ToastInput } from './toast-context';

/** One glass toast at a time, at the top of the app column, announced politely. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(ToastInput & { id: number }) | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current);
    setToast(null);
  }, []);

  const show = useCallback(
    (input: ToastInput) => {
      window.clearTimeout(timer.current);
      setToast({ ...input, id: Date.now() });
      timer.current = window.setTimeout(dismiss, input.durationMs ?? (input.action ? 5000 : 3200));
    },
    [dismiss],
  );

  const api = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+8px)] z-[60] mx-auto flex max-w-app justify-center px-screen"
        >
          {toast && (
            <div
              key={toast.id}
              className="glass-selected pointer-events-auto flex animate-enter-up items-center gap-3 rounded-full py-2 pl-4 pr-2 text-secondary text-ink"
            >
              <span className="py-1.5">{toast.message}</span>
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick();
                    dismiss();
                  }}
                  className="press h-8 shrink-0 rounded-full bg-cta px-3.5 text-label font-medium text-white"
                >
                  {toast.action.label}
                </button>
              )}
            </div>
          )}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}
