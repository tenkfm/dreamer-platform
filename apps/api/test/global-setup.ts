import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { prepareTestDatabase } from './database';

/** Brings the test database up to the current migrations, once per run. */
export async function setup(): Promise<void> {
  process.env.DIRECT_URL ??= readDotEnv('DIRECT_URL');
  await prepareTestDatabase();
}

/** The repo-root .env as a file - CI writes one too. */
function readDotEnv(key: string): string | undefined {
  try {
    const text = readFileSync(resolve(__dirname, '../../../.env'), 'utf8');
    const line = text.split('\n').find((row) => row.startsWith(`${key}=`));
    return line?.slice(key.length + 1).trim() || undefined;
  } catch {
    return undefined;
  }
}
