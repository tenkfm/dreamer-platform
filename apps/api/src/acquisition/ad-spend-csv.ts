/*
  Ad spend from the networks' CSV exports. The canonical columns are
  date,network,campaign,creative,spend_usd,installs; Meta Ads Manager and
  TikTok Ads Manager exports are read as they come (their header names are
  mapped below). Amounts are taken as USD - export in USD.
*/

export interface AdSpendRow {
  date: string;
  network: string;
  campaign: string;
  creative: string;
  spendUsd: number;
  installs: number | null;
}

const ALIASES: Record<keyof Omit<AdSpendRow, 'network'> | 'network', string[]> = {
  date: ['date', 'day', 'reporting starts', 'stat_time_day', 'by day', 'date_start'],
  network: ['network', 'source', 'channel'],
  campaign: ['campaign', 'campaign name', 'campaign_name'],
  creative: ['creative', 'ad name', 'ad_name', 'ad'],
  spendUsd: ['spend_usd', 'spend', 'amount spent (usd)', 'amount spent', 'cost', 'total cost'],
  installs: ['installs', 'app installs', 'mobile app installs', 'app_install'],
};

/** RFC 4180-ish: quoted fields, doubled quotes, commas or semicolons, a BOM. */
export function parseCsv(text: string): string[][] {
  const body = text.replace(/^\uFEFF/, '');
  const firstLine = body.split(/\r?\n/, 1)[0] ?? '';
  const sep =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]!;
    if (quoted) {
      if (ch === '"' && body[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && body[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((f) => f.trim())) rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  row.push(field);
  if (row.some((f) => f.trim())) rows.push(row);
  return rows;
}

function toIsoDate(value: string): string | null {
  const v = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
  if (us) return `${us[3]}-${us[1]!.padStart(2, '0')}-${us[2]!.padStart(2, '0')}`;
  return null;
}

const toNumber = (value: string) => Number(value.replace(/[$\s,]/g, ''));

export interface ParsedAdSpend {
  rows: AdSpendRow[];
  /** Line numbers (1-based, header = 1) that could not be read, with why. */
  skipped: Array<{ line: number; reason: string }>;
}

export function adSpendFromCsv(text: string, network?: string): ParsedAdSpend {
  const [header, ...lines] = parseCsv(text);
  if (!header) return { rows: [], skipped: [] };
  const names = header.map((h) => h.trim().toLowerCase());
  const column = (field: keyof typeof ALIASES) =>
    names.findIndex((n) => ALIASES[field].includes(n));
  const at = {
    date: column('date'),
    network: column('network'),
    campaign: column('campaign'),
    creative: column('creative'),
    spendUsd: column('spendUsd'),
    installs: column('installs'),
  };
  if (at.date < 0 || at.campaign < 0 || at.spendUsd < 0)
    throw new Error(`The CSV needs date, campaign and spend columns; found: ${header.join(', ')}`);
  if (at.network < 0 && !network) throw new Error('No network column: pass --network=meta|tiktok');

  const rows: AdSpendRow[] = [];
  const skipped: ParsedAdSpend['skipped'] = [];
  lines.forEach((fields, i) => {
    const line = i + 2;
    const cell = (index: number) => (index >= 0 ? (fields[index] ?? '').trim() : '');
    const date = toIsoDate(cell(at.date));
    const spend = toNumber(cell(at.spendUsd));
    const campaign = cell(at.campaign);
    // Exports end with a totals row that has no date.
    if (!date) return skipped.push({ line, reason: 'no date' });
    if (!campaign) return skipped.push({ line, reason: 'no campaign' });
    if (!Number.isFinite(spend) || spend < 0) return skipped.push({ line, reason: 'bad spend' });
    const installs = at.installs >= 0 && cell(at.installs) ? toNumber(cell(at.installs)) : null;
    rows.push({
      date,
      network: (cell(at.network) || network!).toLowerCase(),
      campaign,
      creative: cell(at.creative),
      spendUsd: Math.round(spend * 100) / 100,
      installs: installs !== null && Number.isFinite(installs) ? Math.round(installs) : null,
    });
  });
  return { rows, skipped };
}
