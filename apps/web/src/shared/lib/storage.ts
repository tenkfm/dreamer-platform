/**
 * JSON over Web Storage that never throws: private mode, a full quota or a
 * value written by an older build all read as "nothing stored".
 */
export type StorageKind = 'local' | 'session';

function area(kind: StorageKind): Storage | null {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export function readJson<T>(key: string, kind: StorageKind = 'local'): T | null {
  try {
    const raw = area(kind)?.getItem(key);
    return raw == null ? null : (JSON.parse(raw) as T);
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown, kind: StorageKind = 'local'): void {
  try {
    area(kind)?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable: the value simply does not survive a reload.
  }
}

export function removeKey(key: string, kind: StorageKind = 'local'): void {
  try {
    area(kind)?.removeItem(key);
  } catch {
    // Nothing to clean up.
  }
}
