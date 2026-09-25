import { createContext, useContext } from 'react';

export type ToastInput = {
  message: string;
  /** Optional inline action ("Set as default"). */
  action?: { label: string; onClick: () => void };
  durationMs?: number;
};

export type ToastApi = { show(toast: ToastInput): void; dismiss(): void };

export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>');
  return api;
}
