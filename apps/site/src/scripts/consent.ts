import { bannerFor, pixelsAllowed, regionOf, type Choice, type Region } from '../lib/consent-rules';

/*
  The cookie banner and the ad pixels (Meta, TikTok). Rules in consent-rules.ts:
  opt-in regions see "Accept / Reject" and get no pixel before "Accept"; the
  rest get the pixels with the page and a notice with "Opt out". Caddy answers
  /api/site.json with the visitor's country (Cloudflare) and the pixel ids
  (env META_PIXEL_ID, TIKTOK_PIXEL_ID) - an empty id loads nothing.

  Pixel events carry an event name only: never a dream, an email or any text.
*/

/** What the pages report to the pixels. */
export type PixelEvent = 'AppStoreClick' | 'InterpretSubmit' | 'ViewContent' | 'Lead';

const META: Record<PixelEvent, ['track' | 'trackCustom', string]> = {
  AppStoreClick: ['trackCustom', 'AppStoreClick'],
  InterpretSubmit: ['trackCustom', 'InterpretSubmit'],
  ViewContent: ['track', 'ViewContent'],
  Lead: ['track', 'Lead'],
};
const TIKTOK: Record<PixelEvent, string> = {
  AppStoreClick: 'ClickButton',
  InterpretSubmit: 'InterpretSubmit',
  ViewContent: 'ViewContent',
  Lead: 'SubmitForm',
};

interface SiteConfig {
  country?: string;
  metaPixel?: string;
  tiktokPixel?: string;
}
type Queue = ((...args: unknown[]) => void) & Record<string, unknown>;
declare global {
  interface Window {
    fbq?: Queue;
    _fbq?: Queue;
    ttq?: Queue & unknown[];
    TiktokAnalyticsObject?: string;
    mcPixels?: { track(event: PixelEvent): void };
  }
  interface Navigator {
    globalPrivacyControl?: boolean;
  }
}

const KEY = 'mc.consent';
const readChoice = (): Choice => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
};
const saveChoice = (choice: Exclude<Choice, null>) => {
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    // Private mode: the choice holds for this page only.
  }
};

function addScript(src: string) {
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

/** Meta's base code: a queue until fbevents.js arrives. */
function loadMeta(id: string) {
  if (window.fbq) return;
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) (fbq.callMethod as (...a: unknown[]) => void)(...args);
    else (fbq.queue as unknown[]).push(args);
  } as Queue;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.queue = [];
  window.fbq = fbq;
  window._fbq = fbq;
  addScript('https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', id);
  fbq('track', 'PageView');
}

/** TikTok's base code: method stubs that queue until events.js arrives. */
function loadTikTok(id: string) {
  if (window.ttq) return;
  window.TiktokAnalyticsObject = 'ttq';
  const ttq = [] as unknown as Queue & unknown[];
  const methods = [
    'page',
    'track',
    'identify',
    'instances',
    'debug',
    'on',
    'off',
    'once',
    'ready',
    'alias',
    'group',
    'enableCookie',
    'disableCookie',
    'holdConsent',
    'revokeConsent',
    'grantConsent',
  ];
  for (const m of methods) ttq[m] = (...args: unknown[]) => ttq.push([m, ...args]);
  window.ttq = ttq;
  const src = 'https://analytics.tiktok.com/i18n/pixel/events.js';
  ttq._i = { [id]: Object.assign([], { _u: src }) };
  ttq._t = { [id]: Date.now() };
  ttq._o = { [id]: {} };
  addScript(`${src}?sdkid=${encodeURIComponent(id)}&lib=ttq`);
  (ttq.page as () => void)();
}

let config: SiteConfig = {};
let configured = false;
let region: Region = 'opt-in';
let live = false;
const pending: PixelEvent[] = [];
const gpc = navigator.globalPrivacyControl === true;

function startPixels() {
  if (live) return;
  live = true;
  if (config.metaPixel) loadMeta(config.metaPixel);
  if (config.tiktokPixel) loadTikTok(config.tiktokPixel);
  for (const e of pending.splice(0)) send(e);
}

function stopPixels() {
  live = false;
  window.fbq?.('consent', 'revoke');
  (window.ttq?.revokeConsent as (() => void) | undefined)?.();
}

function send(event: PixelEvent) {
  const [method, name] = META[event];
  window.fbq?.(method, name);
  (window.ttq?.track as ((name: string) => void) | undefined)?.(TIKTOK[event]);
}

window.mcPixels = {
  track(event) {
    if (live) send(event);
    // Before the config arrives: keep it, it goes once the pixels may load.
    else if (!configured) pending.push(event);
  },
};

// --- The banner ---------------------------------------------------------------

const banner = document.getElementById('consent');
function show(kind: 'consent' | 'notice') {
  if (!banner) return;
  banner.dataset.kind = kind;
  banner.hidden = false;
}
function hide() {
  if (banner) banner.hidden = true;
}

banner?.addEventListener('click', (e) => {
  const action = (e.target as HTMLElement).closest<HTMLElement>('[data-consent]')?.dataset.consent;
  if (action === 'accept' || action === 'ok') {
    saveChoice('granted');
    startPixels();
    hide();
  } else if (action === 'reject' || action === 'optout') {
    saveChoice('denied');
    stopPixels();
    hide();
  }
});

// "Your privacy choices" in the footer opens the banner of the visitor's region again.
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('[data-privacy-choices]')) {
    e.preventDefault();
    show(region === 'opt-in' ? 'consent' : 'notice');
  }
});

// Every App Store link on every page counts as one click for the pixels.
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('a[href*="apps.apple.com"]'))
    window.mcPixels?.track('AppStoreClick');
});

async function init() {
  try {
    const res = await fetch('/api/site.json', { cache: 'no-store' });
    if (res.ok) config = (await res.json()) as SiteConfig;
  } catch {
    // No config (local dev, a blocked request): no pixels, the opt-in banner.
  }
  configured = true;
  region = regionOf(config.country);
  const choice = readChoice();
  if (pixelsAllowed(region, choice, gpc)) startPixels();
  else pending.length = 0;
  const kind = bannerFor(region, choice, gpc);
  if (kind) show(kind);
}
void init();
