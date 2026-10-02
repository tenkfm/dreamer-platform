import { resolve } from 'node:path';
import { GlobalFonts, createCanvas, loadImage } from '@napi-rs/canvas';

/*
  The quiet mark at the bottom of every dream video: the app icon in a
  circle, then the app's name in the caption face. Drawn once per process as a
  transparent PNG; ffmpeg lays it over each frame after the vignette, so it
  stays crisp and white like the captions.
*/

export const BRAND_NAME = 'Mooncatch: Dream Meaning';
/** Its bottom edge sits this far above the bottom of the frame. */
export const BRAND_MARK_BOTTOM = 120;

const ASSETS = resolve(__dirname, '../../assets');
const FONT_FAMILY = 'Dreamer Mark';
const FONT_SIZE = 48;
const ICON = 58;
const GAP = 16;
/** Room around the drawing for the shadow. */
const PAD = 14;
const NAVY = '30, 42, 74';

let mark: Promise<Buffer> | null = null;

/**
 * Where a capital's ink really is, relative to the baseline it was drawn on
 * (negative = above): read off a drawn "M", because Skia's metrics for this
 * italic do not match where it puts the glyph, and centring by them set the
 * icon visibly low.
 */
function capInk(font: string): { top: number; bottom: number } {
  const size = FONT_SIZE * 3;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.font = font;
  ctx.fillStyle = '#fff';
  const baseline = Math.round(size * 0.66);
  ctx.fillText('M', FONT_SIZE / 2, baseline);
  const { data } = ctx.getImageData(0, 0, size, size);
  const inked = (y: number) => {
    for (let x = 0; x < size; x++) if (data[(y * size + x) * 4 + 3]! > 128) return true;
    return false;
  };
  let top = 0;
  while (top < size && !inked(top)) top++;
  let bottom = size - 1;
  while (bottom > top && !inked(bottom)) bottom--;
  return { top: top - baseline, bottom: bottom + 1 - baseline };
}

async function draw(): Promise<Buffer> {
  if (!GlobalFonts.has(FONT_FAMILY))
    GlobalFonts.registerFromPath(
      resolve(ASSETS, 'fonts/CormorantGaramond-SemiBoldItalic.ttf'),
      FONT_FAMILY,
    );
  const font = `${FONT_SIZE}px "${FONT_FAMILY}"`;
  const measure = createCanvas(1, 1).getContext('2d');
  measure.font = font;
  const metrics = measure.measureText(BRAND_NAME);
  const textWidth = Math.ceil(metrics.width);
  // The icon's centre sits on the middle of the capitals: centring the whole text box would
  // count the tail of the "g" and leave the words riding high next to the icon. (The 8 px
  // keep ink that strays past the metrics inside the canvas.)
  const ink = capInk(font);
  // Baseline offset that puts the middle of the capitals on the icon's centre.
  const shift = -(ink.top + ink.bottom) / 2;
  const above = Math.max(ICON / 2, metrics.actualBoundingBoxAscent - shift + 8);
  const below = Math.max(ICON / 2, shift + metrics.actualBoundingBoxDescent + 8);
  const half = Math.ceil(Math.max(above, below));
  const height = half * 2 + PAD * 2;
  const canvas = createCanvas(PAD * 2 + ICON + GAP + textWidth, height);
  const ctx = canvas.getContext('2d');
  const middle = height / 2;

  // The icon, clipped to a circle, under the same soft navy shadow as the words.
  const icon = await loadImage(resolve(ASSETS, 'brand/app-icon.png'));
  const cx = PAD + ICON / 2;
  ctx.save();
  ctx.shadowColor = `rgba(${NAVY}, 0.45)`;
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  ctx.beginPath();
  ctx.arc(cx, middle, ICON / 2, 0, Math.PI * 2);
  ctx.fillStyle = `rgb(${NAVY})`;
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, middle, ICON / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(icon, PAD, middle - ICON / 2, ICON, ICON);
  ctx.restore();
  // A thin light ring keeps a dark icon from melting into a dark sky.
  ctx.beginPath();
  ctx.arc(cx, middle, ICON / 2 - 0.75, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // The name: white at three quarters, a navy outline and shadow - the old ASS "Mark" style.
  const x = PAD + ICON + GAP;
  const baseline = middle + shift;
  ctx.font = font;
  ctx.lineJoin = 'round';
  ctx.shadowColor = `rgba(${NAVY}, 0.45)`;
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.strokeStyle = `rgba(${NAVY}, 0.5)`;
  ctx.lineWidth = 3;
  ctx.strokeText(BRAND_NAME, x, baseline);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fillText(BRAND_NAME, x, baseline);

  return canvas.toBuffer('image/png');
}

/** The mark as a PNG, drawn on first use. */
export function brandMark(): Promise<Buffer> {
  mark ??= draw().catch((error: unknown) => {
    mark = null;
    throw error;
  });
  return mark;
}
