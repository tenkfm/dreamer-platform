import { useSyncExternalStore } from 'react';
import { readJson, removeKey, writeJson, type StorageKind } from './storage';

/**
 * A tiny external store persisted to Web Storage, for client-only flow state
 * (onboarding answers before sign-up, the dream being recorded). Server state
 * never goes here - that is React Query's job.
 */
export interface PersistedStore<T> {
  get(): T;
  set(update: Partial<T> | ((current: T) => T)): void;
  reset(): void;
  subscribe(listener: () => void): () => void;
  /** React binding: re-renders when the selected slice changes. */
  use<S = T>(select?: (state: T) => S): S;
}

export function createPersistedStore<T extends object>(
  key: string,
  initial: T,
  kind: StorageKind = 'local',
): PersistedStore<T> {
  let state: T = { ...initial, ...(readJson<Partial<T>>(key, kind) ?? {}) };
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());

  const store: PersistedStore<T> = {
    get: () => state,
    set(update) {
      state = typeof update === 'function' ? update(state) : { ...state, ...update };
      writeJson(key, state, kind);
      emit();
    },
    reset() {
      state = { ...initial };
      removeKey(key, kind);
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    use<S = T>(select?: (state: T) => S): S {
      return useSyncExternalStore(store.subscribe, () =>
        select ? select(state) : (state as unknown as S),
      );
    },
  };
  return store;
}
