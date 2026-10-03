/*
  Who sees which cookie banner, and when the ad pixels (Meta, TikTok) may load.

  - Opt-in regions (EU/EEA, the UK and its dependencies, Switzerland): pixels
    load only after "Accept" - the ePrivacy rules and the GDPR require it.
  - Everywhere else (the US, Canada, Australia...): opt-out laws - pixels load
    with the page, a small notice offers "Opt out", and a Global Privacy
    Control signal counts as opting out (California requires it).
  - An unknown country is treated as opt-in: the safe side.
*/

export type Region = 'opt-in' | 'opt-out';
export type Choice = 'granted' | 'denied' | null;
export type Banner = 'consent' | 'notice' | null;

const OPT_IN = new Set(
  (
    'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE ' +
    'IS LI NO GB GI JE GG IM CH'
  ).split(' '),
);

/** `country`: Cloudflare's two-letter code; "XX" (unknown) and "T1" (Tor) are not countries. */
export function regionOf(country: string | null | undefined): Region {
  const code = (country ?? '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX' || code === 'T1') return 'opt-in';
  return OPT_IN.has(code) ? 'opt-in' : 'opt-out';
}

/** May the pixels load now? */
export function pixelsAllowed(region: Region, choice: Choice, gpc: boolean): boolean {
  if (choice === 'denied') return false;
  if (choice === 'granted') return true;
  return region === 'opt-out' && !gpc;
}

/** Which banner to show: none once the visitor chose, nor when GPC already said no. */
export function bannerFor(region: Region, choice: Choice, gpc: boolean): Banner {
  if (choice) return null;
  if (region === 'opt-in') return 'consent';
  return gpc ? null : 'notice';
}
