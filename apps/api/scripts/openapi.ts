import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { stringify } from 'yaml';
import { buildOpenApi } from '../src/contract/openapi';

/**
 * Writes openapi.yaml at the repo root from the code.
 *   pnpm contract          - regenerate
 *   pnpm contract --check  - fail if the committed file is stale (CI)
 */
const target = resolve(__dirname, '../../../openapi.yaml');
const header =
  '# Generated from packages/shared (zod) by apps/api/scripts/openapi.ts - do not edit by hand.\n';
const next = header + stringify(buildOpenApi(), { lineWidth: 0, aliasDuplicateObjects: false });

if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(target, 'utf8');
  } catch {
    // Missing counts as stale.
  }
  if (current !== next) {
    console.error(
      'openapi.yaml is out of date with the code. Run `pnpm contract` and commit the result.',
    );
    process.exit(1);
  }
  console.log('openapi.yaml matches the code.');
} else {
  writeFileSync(target, next);
  console.log(`Wrote ${target}`);
}
