import { describe, expect, it } from 'vitest';
import { adSpendFromCsv, parseCsv } from './ad-spend-csv';

describe('ad spend CSV', () => {
  it('reads quoted fields, doubled quotes, semicolons and a BOM', () => {
    expect(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
    ]);
    expect(parseCsv('a;b\n1;2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('reads the canonical format', () => {
    const { rows } = adSpendFromCsv(
      'date,network,campaign,creative,spend_usd,installs\n2026-10-01,meta,US-dreams,video-3,"1,204.50",310\n',
    );
    expect(rows).toEqual([
      {
        date: '2026-10-01',
        network: 'meta',
        campaign: 'US-dreams',
        creative: 'video-3',
        spendUsd: 1204.5,
        installs: 310,
      },
    ]);
  });

  it('reads a Meta Ads Manager export, skipping its totals row', () => {
    const csv = [
      'Reporting starts,Reporting ends,Campaign name,Ad name,Amount spent (USD),App installs',
      '2026-10-01,2026-10-01,US - Dreams - Broad,Stairs 9x16,$85.20,41',
      ',,,,$85.20,41',
    ].join('\n');
    const { rows, skipped } = adSpendFromCsv(csv, 'meta');
    expect(rows).toEqual([
      {
        date: '2026-10-01',
        network: 'meta',
        campaign: 'US - Dreams - Broad',
        creative: 'Stairs 9x16',
        spendUsd: 85.2,
        installs: 41,
      },
    ]);
    expect(skipped).toEqual([{ line: 3, reason: 'no date' }]);
  });

  it('reads a TikTok export (datetime days, cost)', () => {
    const { rows } = adSpendFromCsv(
      'stat_time_day,campaign_name,cost\n2026-10-02 00:00:00,UK-teeth,40.1\n',
      'tiktok',
    );
    expect(rows[0]).toMatchObject({
      date: '2026-10-02',
      network: 'tiktok',
      campaign: 'UK-teeth',
      spendUsd: 40.1,
      installs: null,
    });
  });

  it('says what is missing', () => {
    expect(() => adSpendFromCsv('day,spend\n2026-10-01,5')).toThrow(/date, campaign and spend/);
    expect(() => adSpendFromCsv('date,campaign,spend\n2026-10-01,x,5')).toThrow(/--network/);
  });
});
