import { fonts } from '../share/share-card.template';
import type { WebResult } from './web-interpreter.service';

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

/** The first sentence, cut at a word under `max` characters. */
export function firstSentence(text: string, max = 150): string {
  const sentence = /^.*?[.!?](?=\s|$)/.exec(text.trim())?.[0] ?? text.trim();
  if (sentence.length <= max) return sentence;
  return `${sentence.slice(0, max).replace(/\s+\S*$/, '')}...`;
}

export const OG_SIZE = { width: 1200, height: 630 } as const;

/**
 * The public page of a shared web interpretation (dreamerapp.io/d/<id>): the
 * title, the lens and the symbols - never the dream itself - and the way to
 * Mooncatch. noindex: people's dreams are private and thin content.
 */
export function sharePageHtml(
  id: string,
  result: WebResult,
  site: string,
  appStore: string,
): string {
  const url = `${site}/d/${id}`;
  const description = firstSentence(result.text);
  const symbols = result.symbols
    .map((s) => `<li><strong>${escape(s.name)}</strong><span>${escape(s.meaning)}</span></li>`)
    .join('');
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(result.title)} - a dream read by Mooncatch</title>
<meta name="robots" content="noindex, nofollow">
<meta name="description" content="${escape(description)}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Mooncatch">
<meta property="og:title" content="${escape(result.title)} - a dream read by Mooncatch">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${escape(url)}">
<meta property="og:image" content="${escape(url)}/card.png">
<meta property="og:image:width" content="${OG_SIZE.width}"><meta property="og:image:height" content="${OG_SIZE.height}">
<meta name="twitter:card" content="summary_large_image">
<meta name="apple-itunes-app" content="app-id=6817921054">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
@font-face{font-family:'Quicksand';font-weight:400;src:url('/fonts/Quicksand-Regular.woff2') format('woff2')}
@font-face{font-family:'Quicksand';font-weight:500;src:url('/fonts/Quicksand-Medium.woff2') format('woff2')}
@font-face{font-family:'Cormorant Garamond';font-style:italic;font-weight:600;src:url('/fonts/CormorantGaramond-SemiBoldItalic.woff2') format('woff2')}
*{box-sizing:border-box}html{background:#eef4fb}
body{margin:0;font-family:'Quicksand',system-ui,sans-serif;color:#1e2a4a;line-height:1.6;background:linear-gradient(180deg,#a9c6ec 0,#d6e3f5 260px,#eef4fb 520px)}
main{max-width:640px;margin:0 auto;padding:28px 22px 56px}
.logo{font-family:'Cormorant Garamond',Georgia,serif;font-style:italic;font-weight:600;font-size:32px;color:#fff;text-decoration:none;text-shadow:0 2px 14px rgba(70,110,180,.35)}
.over{margin:48px 0 8px;font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#3d4a6b}
h1{margin:0;font-weight:500;font-size:34px;line-height:1.2}
.card{margin-top:24px;padding:24px;border-radius:24px;background:rgba(255,255,255,.6);border:1px solid rgba(255,255,255,.85);box-shadow:0 10px 28px rgba(80,110,170,.12)}
.card p{margin:0;font-size:17px;color:#3a4666}
ul{list-style:none;margin:20px 0 0;padding:0;display:grid;gap:10px}
li{display:flex;flex-direction:column;padding:14px 16px;border-radius:18px;background:rgba(255,255,255,.55)}
li span{font-size:14px;color:#4b587a}
.cta{margin-top:28px;display:grid;gap:12px;justify-items:start}
.btn{display:inline-flex;align-items:center;min-height:52px;padding:0 24px;border-radius:999px;background:#2e4677;color:#fff;text-decoration:none;font-weight:500;box-shadow:0 14px 30px rgba(46,70,119,.3)}
.link{color:#3f5e9c}
.note{margin-top:28px;font-size:13px;color:#4b587a}
</style></head>
<body><main>
<a class="logo" href="/">Mooncatch</a>
<p class="over">A dream, read through psychology</p>
<h1>${escape(result.title)}</h1>
<div class="card"><p>${escape(result.text)}</p><ul>${symbols}</ul></div>
<div class="cta">
<a class="btn" href="${escape(`${appStore}?ct=web_share`)}" rel="noopener">See your own dreams in Mooncatch</a>
<a class="link" href="/dream-interpreter">Interpret a dream for free</a>
</div>
<p class="note">Mooncatch is a tool for reflection, not medical or psychological care.</p>
</main></body></html>`;
}

/** The Open Graph preview, 1200x630: sky, the title, the first sentence, the Mooncatch mark. */
export function shareCardOgHtml(result: WebResult): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${fonts()}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${OG_SIZE.width}px;height:${OG_SIZE.height}px;overflow:hidden}
body{position:relative;font-family:'Quicksand',sans-serif;color:#1e2a4a;background:linear-gradient(160deg,#f6d5e5 0%,#c9d8f2 55%,#fbe7c6 100%)}
.logo{position:absolute;top:56px;left:72px;font-family:'Cormorant Garamond',serif;font-style:italic;font-weight:600;font-size:64px;color:#fff;text-shadow:0 4px 24px rgba(70,110,180,.45)}
.text{position:absolute;left:72px;right:72px;bottom:96px}
.title{font-family:'Cormorant Garamond',serif;font-style:italic;font-weight:600;font-size:76px;line-height:1.02;margin-bottom:24px}
.line{font-weight:500;font-size:32px;line-height:1.35;color:#3a4666}
.footer{position:absolute;bottom:40px;left:72px;font-weight:600;font-size:24px;color:#3f5e9c;letter-spacing:.04em}
</style></head><body>
<div class="logo">Mooncatch</div>
<div class="text"><div class="title">${escape(result.title)}</div><div class="line">${escape(firstSentence(result.text, 130))}</div></div>
<div class="footer">dreamerapp.io/dream-interpreter</div>
</body></html>`;
}
