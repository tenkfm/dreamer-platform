import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { stringify } from 'yaml';
import { buildOpenApi } from '../src/contract/openapi';
import { renderTrackingPlan } from './tracking-plan';

/**
 * Writes the generated contract files from the code:
 *   openapi.yaml            - the API contract for iOS
 *   docs/tracking-plan.md   - the analytics events
 *
 *   pnpm contract          - regenerate
 *   pnpm contract --check  - fail if a committed file is stale (CI)
 */
const root = resolve(__dirname, '../../..');
const header =
  '# Generated from packages/shared (zod) by apps/api/scripts/openapi.ts - do not edit by hand.\n';
const files: Array<[string, string]> = [
  [
    resolve(root, 'openapi.yaml'),
    header + stringify(buildOpenApi(), { lineWidth: 0, aliasDuplicateObjects: false }),
  ],
  [resolve(root, 'docs/tracking-plan.md'), renderTrackingPlan()],
];

const check = process.argv.includes('--check');
let stale = 0;
for (const [target, next] of files) {
  if (!check) {
    writeFileSync(target, next);
    console.log(`Wrote ${target}`);
    continue;
  }
  let current = '';
  try {
    current = readFileSync(target, 'utf8');
  } catch {
    // Missing counts as stale.
  }
  if (current !== next) {
    console.error(
      `${target} is out of date with the code. Run \`pnpm contract\` and commit the result.`,
    );
    stale += 1;
  }
}
if (check) {
  if (stale > 0) process.exit(1);
  console.log('Generated contract files match the code.');
}
