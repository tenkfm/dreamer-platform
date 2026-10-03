/*
  The web dream interpreter (/dream-interpreter). Talks to the API through the
  site's own /api/web/* (Caddy adds the proxy key). Nothing personal leaves
  the page except the dream itself, to be interpreted.
*/
import { articleFor } from '../lib/symbol-links';
import { appStoreLink } from '../lib/app-store.mjs';

type Platform = 'ios' | 'android' | 'desktop';
type Locked = 'spiritual' | 'dreamBook' | 'image' | 'voice' | 'journal';
interface Interpretation {
  id: string;
  title: string;
  text: string;
  symbols: { name: string; meaning: string }[];
  safetyFlag: boolean;
  remainingToday: number;
}
interface ApiError {
  error?: { code?: string; message?: string };
}
declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, options: Record<string, unknown>) => string;
      reset: (id?: string) => void;
    };
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    SpeechRecognition?: new () => SpeechRecognitionLike;
  }
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult:
    | ((e: {
        resultIndex: number;
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const symbolIndex = JSON.parse($('symbol-index').textContent ?? '[]') as {
  url: string;
  title: string;
  terms: string[];
}[];

/** An anonymous id for this browser - the unit of the daily limit; never tied to a person. */
function deviceId(): string {
  const key = 'dreamer.deviceId';
  try {
    const known = localStorage.getItem(key);
    if (known) return known;
    const id = crypto.randomUUID();
    localStorage.setItem(key, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}
const DEVICE = deviceId();

function platform(): Platform {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1))
    return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}
const PLATFORM = platform();

/** The ad pixels hear a few steps too, by name only (consent.ts decides whether they run). */
const PIXEL: Record<string, 'InterpretSubmit' | 'ViewContent' | 'Lead'> = {
  interpret_submit: 'InterpretSubmit',
  result_view: 'ViewContent',
  email_submit: 'Lead',
};

function track(event: string, extra: Record<string, string> = {}) {
  const pixel = PIXEL[event];
  if (pixel) window.mcPixels?.track(pixel);
  void fetch('/api/web/events', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ event, deviceId: DEVICE, platform: PLATFORM, ...extra }),
    keepalive: true,
  }).catch(() => undefined);
}

async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/web/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as ApiError;
    throw Object.assign(new Error(payload.error?.message ?? 'Something went wrong'), {
      code: payload.error?.code ?? 'INTERNAL_ERROR',
    });
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

// ---------- Form ----------
const form = $<HTMLFormElement>('dream-form');
const textarea = $<HTMLTextAreaElement>('dream-text');
const submit = $<HTMLButtonElement>('submit');
const note = $('form-note');
const emotions = new Set<string>();

for (const chip of document.querySelectorAll<HTMLButtonElement>('.chip')) {
  chip.addEventListener('click', () => {
    const id = chip.dataset.emotion!;
    const on = !emotions.has(id);
    if (on) emotions.add(id);
    else emotions.delete(id);
    chip.setAttribute('aria-pressed', String(on));
  });
}

// Cloudflare Turnstile, once the server has a key.
let turnstileToken: string | undefined;
let turnstileId: string | undefined;
void api<{ turnstileSiteKey: string | null }>('config')
  .then(({ turnstileSiteKey }) => {
    if (!turnstileSiteKey) return;
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => {
      turnstileId = window.turnstile?.render($('turnstile'), {
        sitekey: turnstileSiteKey,
        size: 'flexible',
        callback: (token: string) => (turnstileToken = token),
        'expired-callback': () => (turnstileToken = undefined),
      });
    };
    document.head.appendChild(script);
  })
  .catch(() => undefined);

// Voice input - the app's way of telling a dream, where the browser can listen.
const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
const mic = $<HTMLButtonElement>('mic');
const micStatus = $('mic-status');
if (Recognition) {
  mic.hidden = false;
  let recognizer: SpeechRecognitionLike | null = null;
  let base = '';
  mic.addEventListener('click', () => {
    if (recognizer) {
      recognizer.stop();
      return;
    }
    recognizer = new Recognition();
    recognizer.lang = navigator.language || 'en-US';
    recognizer.continuous = true;
    recognizer.interimResults = true;
    base = textarea.value.trim() ? `${textarea.value.trim()} ` : '';
    recognizer.onresult = (e) => {
      let finalText = '';
      let interim = '';
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i]!;
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      textarea.value = `${base}${finalText}${interim}`.slice(0, 3000);
    };
    recognizer.onerror = (e) => {
      micStatus.textContent =
        e.error === 'not-allowed' ? 'Allow the microphone to tell your dream by voice.' : '';
    };
    recognizer.onend = () => {
      recognizer = null;
      mic.setAttribute('aria-pressed', 'false');
      micStatus.textContent = '';
    };
    recognizer.start();
    mic.setAttribute('aria-pressed', 'true');
    micStatus.textContent = 'Listening... tap again when you are done.';
  });
}

// ---------- Result ----------
const sections = {
  loading: $('loading'),
  result: $('result'),
  safety: $('safety'),
  limit: $('limit'),
};
let current: Interpretation | null = null;

function show(which: keyof typeof sections | null) {
  for (const [name, el] of Object.entries(sections)) el.hidden = name !== which;
}

function renderResult(r: Interpretation) {
  current = r;
  if (r.safetyFlag) {
    $('safety-text').textContent = r.text;
    show('safety');
    sections.safety.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  $('result-title').textContent = r.title;
  $('result-text').textContent = r.text;
  const list = $('symbols');
  list.replaceChildren(
    ...r.symbols.map((s) => {
      const li = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = s.name;
      const meaning = document.createElement('span');
      meaning.textContent = s.meaning;
      li.append(name, meaning);
      const article = articleFor(s.name, symbolIndex);
      if (article) {
        const link = document.createElement('a');
        link.href = article.url;
        link.textContent = `Read: ${article.title}`;
        li.append(link);
      }
      return li;
    }),
  );
  for (const block of document.querySelectorAll<HTMLElement>('#cta [data-platform]'))
    block.hidden = block.dataset.platform !== PLATFORM;
  $('share-note').textContent = '';
  show('result');
  sections.result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  track('result_view');
}

/** A visible, announced error - in the form or in an email form. */
function alertIn(box: HTMLElement, message: string | null) {
  const text = box.querySelector('p');
  if (text) text.textContent = message ?? '';
  box.hidden = !message;
  if (message) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
const formAlert = $('form-alert');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = textarea.value.trim();
  if (text.length < 20) {
    alertIn(formAlert, 'Tell a little more - a sentence or two about what happened in the dream.');
    textarea.focus();
    return;
  }
  alertIn(formAlert, null);
  submit.disabled = true;
  note.hidden = true;
  show('loading');
  sections.loading.scrollIntoView({ behavior: 'smooth', block: 'center' });
  track('interpret_submit');
  try {
    const result = await api<Interpretation>('interpret', {
      text,
      emotions: [...emotions],
      deviceId: DEVICE,
      turnstileToken,
    });
    renderResult(result);
    note.textContent =
      result.remainingToday > 0
        ? `${result.remainingToday} free ${result.remainingToday === 1 ? 'reading' : 'readings'} left today`
        : 'That was your last free reading today';
    note.hidden = false;
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === 'LIMIT_REACHED') {
      // Nothing more to type today: the form gives way to the app.
      form.hidden = true;
      show('limit');
      for (const block of document.querySelectorAll<HTMLElement>('#cta [data-platform]'))
        block.hidden = block.dataset.platform !== PLATFORM;
      sections.limit.append($('cta'));
      sections.limit.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      show(null);
      alertIn(
        formAlert,
        code === 'BOT_CHECK_FAILED'
          ? 'Please complete the check above and try again.'
          : code === 'RATE_LIMITED'
            ? 'Too many tries in a row - wait a minute and try again.'
            : code === 'VALIDATION_FAILED'
              ? 'Your dream is too long or too short - keep it between a sentence and about 500 words.'
              : 'We could not read your dream right now. Please try again in a minute.',
      );
    }
  } finally {
    submit.disabled = false;
    turnstileToken = undefined;
    if (turnstileId) window.turnstile?.reset(turnstileId);
  }
});

// Locked parts: count the interest, then lead to the app.
for (const el of document.querySelectorAll<HTMLElement>('[data-locked]')) {
  el.addEventListener('click', () => {
    track('locked_lens_click', { locked: el.dataset.locked as Locked });
    if (PLATFORM === 'ios') {
      track('appstore_click', { cta: 'locked' });
      window.location.href = appStoreLink('web_interpreter_locked');
    } else {
      $('cta').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });
}

// App Store links and the QR code.
document.addEventListener('click', (e) => {
  const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href*="apps.apple.com"]');
  if (link) track('appstore_click', { cta: link.dataset.cta === 'qr' ? 'qr' : 'button' });
});

// Email: "Send to my phone" (desktop) and the Android waitlist.
for (const emailForm of document.querySelectorAll<HTMLFormElement>('.email-form')) {
  emailForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const source = emailForm.dataset.source as 'send_to_phone' | 'android_waitlist';
    const input = emailForm.querySelector<HTMLInputElement>('input[type="email"]')!;
    const consent = emailForm.querySelector<HTMLInputElement>('input[name="consent"]')!;
    const done = emailForm.querySelector<HTMLElement>('.done')!;
    const box = emailForm.querySelector<HTMLElement>('.alert')!;
    const button = emailForm.querySelector<HTMLButtonElement>('button')!;
    done.hidden = true;
    if (!input.checkValidity()) {
      alertIn(box, 'Check the email address.');
      input.focus();
      return;
    }
    alertIn(box, null);
    button.disabled = true;
    try {
      await api('leads', {
        email: input.value,
        source,
        marketingConsent: consent.checked,
        deviceId: DEVICE,
      });
      track('email_submit', { cta: source });
      done.textContent =
        source === 'send_to_phone'
          ? 'Sent - open the email on your iPhone.'
          : "You're on the list - we'll write when Mooncatch comes to Android.";
      done.hidden = false;
      input.value = '';
    } catch {
      alertIn(box, 'We could not send it right now - try again in a minute.');
    } finally {
      button.disabled = false;
    }
  });
}

// Share: a public page with the reading, never the dream.
$('share').addEventListener('click', async () => {
  if (!current) return;
  const shareNote = $('share-note');
  try {
    const { url } = await api<{ url: string }>(`interpretations/${current.id}/share`, {
      deviceId: DEVICE,
    });
    if (navigator.share) {
      await navigator.share({
        title: current.title,
        text: 'What my dream means - read by Mooncatch',
        url,
      });
    } else {
      await navigator.clipboard.writeText(url);
      shareNote.textContent = `Link copied: ${url}`;
    }
  } catch (error) {
    if ((error as Error).name !== 'AbortError')
      shareNote.textContent = 'Could not make a share link right now.';
  }
});

$('again').addEventListener('click', () => {
  textarea.value = '';
  show(null);
  textarea.focus();
});
