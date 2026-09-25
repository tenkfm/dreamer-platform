import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { adSpendFromCsv } from '../src/acquisition/ad-spend-csv';
import { Gate1ReportService } from '../src/acquisition/gate1-report.service';
import { arg, bootContext } from './eval/common';

/**
 * Ad spend into the Gate 1 report (BE-09.4), from a network's CSV export.
 *
 *   pnpm --filter @dreamer/api ad-spend:import --file=meta-2026-10-01.csv --network=meta [--to-posthog]
 *
 * Re-importing a day replaces its rows (date + network + campaign + creative).
 * --to-posthog also sends each row as `ad_spend_recorded` for the PostHog
 * dashboard (not deduplicated there: send a day once).
 */
async function main(): Promise<void> {
  const file = arg('file');
  if (!file) throw new Error('Pass --file=export.csv [--network=meta|tiktok]');
  const { rows, skipped } = adSpendFromCsv(readFileSync(file, 'utf8'), arg('network'));
  const app = await bootContext();
  const imported = await app
    .get(Gate1ReportService)
    .importAdSpend(rows, { toPostHog: process.argv.includes('--to-posthog') });
  console.log(`Imported ${imported} rows, $${rows.reduce((s, r) => s + r.spendUsd, 0).toFixed(2)}`);
  for (const s of skipped) console.log(`  skipped line ${s.line}: ${s.reason}`);
  await app.close();
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
