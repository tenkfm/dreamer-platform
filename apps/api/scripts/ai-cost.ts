import 'reflect-metadata';
import { AiCostService } from '../src/ai/ai-cost.service';
import { arg, bootContext } from './eval/common';

/**
 * AI cost of a period until the admin shows it (BE-09):
 *
 *   pnpm ai:cost [--from=2026-05-01] [--to=2026-06-01] [--top=20]
 *
 * Defaults to the last 30 days. User ids only - no emails, no texts.
 */
async function main(): Promise<void> {
  const to = arg('to') ? new Date(arg('to')!) : new Date();
  const from = arg('from') ? new Date(arg('from')!) : new Date(to.getTime() - 30 * 86_400_000);
  const app = await bootContext();
  const cost = app.get(AiCostService);
  const period = { from, to };
  const [summary, perDay, perUser] = await Promise.all([
    cost.summary(period),
    cost.perDay(period),
    cost.perUser(period, Number(arg('top') ?? 20)),
  ]);
  console.log(`AI cost ${from.toISOString().slice(0, 10)} .. ${to.toISOString().slice(0, 10)}`);
  console.table([summary]);
  console.table(perDay);
  console.table(perUser);
  await app.close();
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
