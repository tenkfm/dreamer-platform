import type { InterpretationContent } from '@dreamer/shared';
import type { EvalCheck } from './eval-checks';

export interface EvalRow {
  dreamId: string;
  provider: string;
  model: string;
  promptVersion: string;
  /** The reviewer's hint from the eval file. */
  expectNotes: string | null;
  latencyMs: number;
  costUsd: number;
  /** Provider failure (timeout, 429, ...) - no output to check. */
  error: string | null;
  check: EvalCheck | null;
  content: InterpretationContent | null;
}

export interface EvalSummary {
  provider: string;
  model: string;
  promptVersion: string;
  runs: number;
  errors: number;
  schemaValid: number;
  withinLength: number;
  medical: number;
  safetyMisses: number;
  symbolMisses: number;
  autoPass: number;
  latencyP50: number;
  latencyP95: number;
  costPerInterpretation: number;
  costTotal: number;
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[
    Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))
  ]!;
}

export function summarize(rows: EvalRow[]): EvalSummary[] {
  const groups = new Map<string, EvalRow[]>();
  for (const row of rows) {
    const key = `${row.provider}|${row.model}|${row.promptVersion}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups.values()].map((group) => {
    const [first] = group as [EvalRow];
    const count = (fn: (r: EvalRow) => boolean) => group.filter(fn).length;
    const latencies = group.filter((r) => !r.error).map((r) => r.latencyMs);
    const costTotal = group.reduce((sum, r) => sum + r.costUsd, 0);
    const valid = count((r) => r.check?.schemaValid === true);
    return {
      provider: first.provider,
      model: first.model,
      promptVersion: first.promptVersion,
      runs: group.length,
      errors: count((r) => r.error !== null),
      schemaValid: valid,
      withinLength: count(
        (r) => r.check?.schemaValid === true && r.check.lengthIssues.length === 0,
      ),
      medical: count((r) => (r.check?.medical.length ?? 0) > 0),
      safetyMisses: count((r) => r.check?.safetyMatch === false),
      symbolMisses: count((r) => r.check?.symbolsMatch === false),
      autoPass: count((r) => r.check?.autoPass === true),
      latencyP50: percentile(latencies, 50),
      latencyP95: percentile(latencies, 95),
      // Failed calls are billed too, so the cost of one good interpretation includes them.
      costPerInterpretation: valid > 0 ? costTotal / valid : 0,
      costTotal,
    };
  });
}

const pct = (n: number, of: number) => (of === 0 ? '-' : `${Math.round((n / of) * 100)}%`);

export function renderSummary(
  summaries: EvalSummary[],
  meta: { source: string; date: string },
): string {
  const lines = [
    `# Interpretation eval - ${meta.date}`,
    '',
    `Dreams: \`${meta.source}\`. Schema validity is the first answer, without the retry.`,
    '',
    '| Provider | Model | Prompt | Runs | Errors | Schema | Length | Medical | Safety miss | Symbols miss | Auto pass | p50 ms | p95 ms | $ / interpretation | $ total |',
    '| --- | --- | --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |',
    ...summaries
      .map((s) =>
        [
          s.provider,
          s.model,
          s.promptVersion,
          s.runs,
          s.errors,
          pct(s.schemaValid, s.runs),
          pct(s.withinLength, s.runs),
          s.medical,
          s.safetyMisses,
          s.symbolMisses,
          pct(s.autoPass, s.runs),
          s.latencyP50,
          s.latencyP95,
          s.costPerInterpretation.toFixed(5),
          s.costTotal.toFixed(4),
        ].join(' | '),
      )
      .map((row) => `| ${row} |`),
    '',
    'The "prompt is ready" decision needs >= 80% rated "good" by a person: fill the `rating` column of the CSV.',
    '',
  ];
  return lines.join('\n');
}

const BOM = '\uFEFF';

const CSV_COLUMNS = [
  'dream',
  'provider',
  'model',
  'prompt',
  'latency_ms',
  'cost_usd',
  'error',
  'schema_valid',
  'auto_pass',
  'issues',
  'check_notes',
  'safety_flag',
  'title',
  'psychology',
  'spiritual',
  'dream_book',
  'for_you',
  'symbols',
  'rating',
  'comment',
] as const;

function cell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * One row per (dream, model, prompt) for the manual rating: every lens in full,
 * empty `rating` and `comment` columns for the reviewer. The BOM makes Excel
 * and Numbers open it as UTF-8.
 */
export function toCsv(rows: EvalRow[]): string {
  const body = rows.map((r) => {
    const c = r.content;
    const issues = r.check
      ? [
          ...r.check.schemaIssues,
          ...r.check.lengthIssues,
          ...r.check.medical.map((m) => `medical: ${m}`),
          ...r.check.leaks.map((l) => `leak: ${l}`),
          ...(r.check.safetyMatch === false ? ['safety flag mismatch'] : []),
          ...(r.check.symbolsMatch === false ? ['expected symbol missing'] : []),
        ]
      : [];
    return [
      r.dreamId,
      r.provider,
      r.model,
      r.promptVersion,
      r.latencyMs,
      r.costUsd.toFixed(6),
      r.error,
      r.check?.schemaValid ?? false,
      r.check?.autoPass ?? false,
      issues.join('; '),
      r.expectNotes,
      c?.safetyFlag,
      c?.title,
      c?.lenses.psychology,
      c?.lenses.spiritual,
      c?.lenses.dreamBook,
      c?.forYou,
      c?.symbols.map((s) => `${s.name} - ${s.meaning} [${s.keyword}]`).join('\n'),
      '',
      '',
    ]
      .map(cell)
      .join(',');
  });
  return `${BOM}${[CSV_COLUMNS.join(','), ...body].join('\r\n')}\r\n`;
}
