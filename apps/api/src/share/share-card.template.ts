import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Bump when the layout changes: every card is rendered again (the version is in its hash). */
export const SHARE_CARD_TEMPLATE_VERSION = 'v1';
export const SHARE_CARD_SIZE = { width: 1080, height: 1920 } as const;

/** apps/api/assets, from src/share (dev) and dist/share (build) alike. */
const FONTS_DIR = resolve(__dirname, '../../assets/fonts');

let fontFaces: string | null = null;
/** The brand fonts inlined, so the render never waits on the network. */
export function fonts(): string {
  if (fontFaces) return fontFaces;
  const face = (family: string, file: string, weight: number, style: string) =>
    `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${readFileSync(resolve(FONTS_DIR, file)).toString('base64')}) format('woff2');font-weight:${weight};font-style:${style};}`;
  fontFaces = [
    face('Quicksand', 'Quicksand-Medium.woff2', 500, 'normal'),
    face('Quicksand', 'Quicksand-SemiBold.woff2', 600, 'normal'),
    face('Cormorant Garamond', 'CormorantGaramond-MediumItalic.woff2', 500, 'italic'),
    face('Cormorant Garamond', 'CormorantGaramond-SemiBoldItalic.woff2', 600, 'italic'),
  ].join('\n');
  return fontFaces;
}

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

export interface ShareCardContent {
  title: string;
  /** One line of the interpretation. */
  line: string;
  /** The dream image as a data URI, or null (no image: the sky gradient alone). */
  image: string | null;
}

/**
 * The Stories card, 1080x1920: the dream image full-bleed under a soft veil,
 * the title in Cormorant, one line of the interpretation, the Dreamer mark.
 * Colours are the app's tokens (apps/web/src/shared/styles/tokens.css).
 */
export function shareCardHtml(content: ShareCardContent): string {
  const background = content.image
    ? `url('${content.image}') center/cover no-repeat`
    : 'linear-gradient(180deg,#f6d5e5 0%,#c9d8f2 55%,#fbe7c6 100%)';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${fonts()}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;overflow:hidden}
body{position:relative;font-family:'Quicksand',sans-serif;color:#1e2a4a;background:${background}}
.veil{position:absolute;inset:0;background:linear-gradient(180deg,rgba(238,244,251,0) 38%,rgba(238,244,251,.78) 66%,rgba(238,244,251,.94) 100%)}
.logo{position:absolute;top:120px;left:0;right:0;text-align:center;font-family:'Cormorant Garamond',serif;font-style:italic;font-weight:600;font-size:92px;color:#fff;text-shadow:0 4px 28px rgba(70,110,180,.45)}
.text{position:absolute;left:96px;right:96px;bottom:250px}
.overline{font-weight:600;font-size:30px;letter-spacing:.18em;text-transform:uppercase;color:#3d4a6b;margin-bottom:28px}
.title{font-family:'Cormorant Garamond',serif;font-style:italic;font-weight:600;font-size:96px;line-height:1.02;margin-bottom:36px}
.line{font-weight:500;font-size:44px;line-height:1.35;color:#3a4666}
.footer{position:absolute;bottom:110px;left:0;right:0;text-align:center;font-weight:600;font-size:32px;color:#3f5e9c;letter-spacing:.04em}
</style></head><body>
<div class="veil"></div>
<div class="logo">Dreamer</div>
<div class="text">
<div class="overline">Last night I dreamed</div>
<div class="title">${escape(content.title)}</div>
<div class="line">${escape(content.line)}</div>
</div>
<div class="footer">Understand your dreams - Dreamer</div>
</body></html>`;
}

/** The first sentence of the lens, cut at a word under `max` characters. */
export function oneLine(text: string, max = 120): string {
  const sentence = /^.*?[.!?](?=\s|$)/.exec(text.trim())?.[0] ?? text.trim();
  if (sentence.length <= max) return sentence;
  return `${sentence.slice(0, max).replace(/\s+\S*$/, '')}...`;
}
