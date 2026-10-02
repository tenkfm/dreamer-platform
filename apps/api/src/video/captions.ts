/** A word of the voice-over with its time in the audio (DreamAudio.wordTimings). */
export interface TimedWord {
  word: string;
  startSec: number;
  endSec: number;
}

export const VIDEO_SIZE = { width: 1080, height: 1920 } as const;
/** The caption face: the logo's Cormorant Garamond, as the TTF in assets/fonts names its family. */
export const CAPTION_FONT = 'Cormorant Garamond Light SemiBold';

const time = (sec: number) => {
  const cs = Math.max(0, Math.round(sec * 100));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
};

/** ASS treats {, } and \ as markup; a spoken word never needs them. */
const clean = (word: string) => word.replace(/[{}\\]/g, '').trim();

/**
 * Word-by-word captions as an ASS script for ffmpeg's libass: one word at a
 * time in the middle of the frame, in the logo's italic serif, each held until
 * the next one starts (no flicker between words) and eased in with a small
 * scale. A quiet "Dreamer" mark sits at the bottom for the whole video.
 */
export function captionsAss(words: TimedWord[], durationSec: number): string {
  const { width, height } = VIDEO_SIZE;
  const spoken = words.filter((w) => clean(w.word));
  const events = spoken.map((w, i) => {
    const next = spoken[i + 1];
    // Hold the word until the next one starts, a beat longer for the last one.
    const end = next ? Math.max(w.endSec, next.startSec) : Math.min(durationSec, w.endSec + 0.6);
    return `Dialogue: 0,${time(w.startSec)},${time(end)},Word,,0,0,0,,{\\fad(60,40)\\fscx92\\fscy92\\t(0,140,\\fscx100\\fscy100)}${clean(w.word)}`;
  });
  return [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    // White words, a soft navy outline and shadow (the app's #1e2a4a) so they read on any sky.
    `Style: Word,${CAPTION_FONT},156,&H00FFFFFF,&H00FFFFFF,&H604A2A1E,&H7A4A2A1E,0,1,0,0,100,100,0,0,1,3,5,5,60,60,0,1`,
    `Style: Mark,${CAPTION_FONT},58,&H40FFFFFF,&H40FFFFFF,&H804A2A1E,&H904A2A1E,0,1,0,0,100,100,1,0,1,1.5,2,2,60,60,120,1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    ...events,
    `Dialogue: 1,${time(0)},${time(durationSec)},Mark,,0,0,0,,Dreamer`,
    '',
  ].join('\n');
}
