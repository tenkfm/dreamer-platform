import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

/** Knowledge base files (BE-17). `raw/` is what was downloaded and is git-ignored. */
export const KB_DIR = resolve(__dirname, '../../kb');
export const RAW_DIR = resolve(KB_DIR, 'raw');
export const REPORTS_DIR = resolve(KB_DIR, 'reports');

/** Contact the open scholarly APIs ask for (polite pool). The project's address, never a person's. */
export const CONTACT = 'support@dreamerapp.io';
export const USER_AGENT = `DreamerKB/1.0 (mailto:${CONTACT})`;

export const kbPath = (...parts: string[]) => resolve(KB_DIR, ...parts);

export function readJsonl<T>(path: string): T[] {
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as T);
}

export function writeJsonl(path: string, rows: unknown[]): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(
    path,
    rows.map((row) => JSON.stringify(row)).join('\n') + (rows.length ? '\n' : ''),
  );
}

export function writeText(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

/** "The snake" -> "snake", "Wedding ring" -> "wedding-ring". */
export const slugOf = (text: string) =>
  text
    .toLowerCase()
    .replace(/^(a|an|the) /, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const today = () => new Date().toISOString().slice(0, 10);

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

export class BudgetExhausted extends Error {}

/**
 * GET with retries for 429/5xx and network errors. A 429 that persists means the
 * free daily budget is spent: the caller stops and keeps what it has.
 */
export async function getWithRetry(
  url: string,
  { tries = 4, timeoutMs = 60_000 }: { tries?: number; timeoutMs?: number } = {},
): Promise<Response> {
  let last: unknown;
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'user-agent': USER_AGENT },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.ok || res.status === 404) return res;
      last = new Error(`HTTP ${res.status}`);
      if (res.status === 429 && attempt === tries) throw new BudgetExhausted(String(res.status));
      if (res.status < 500 && res.status !== 429) throw last;
    } catch (error) {
      if (error instanceof BudgetExhausted) throw error;
      last = error;
    }
    await sleep(1000 * 2 ** attempt);
  }
  throw last instanceof Error ? last : new Error(String(last));
}

export function arg(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

export const flag = (name: string) => process.argv.includes(`--${name}`);
