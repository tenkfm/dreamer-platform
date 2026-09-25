import type { WordTiming } from '@dreamer/shared';

/**
 * ElevenLabs' `alignment`: one entry per character of the text read, with its
 * start and end in seconds (the /with-timestamps API, passed through by kie.ai).
 */
export interface CharacterAlignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

export function isAlignment(value: unknown): value is CharacterAlignment {
  const a = value as Partial<CharacterAlignment> | null;
  return (
    !!a &&
    Array.isArray(a.characters) &&
    Array.isArray(a.character_start_times_seconds) &&
    Array.isArray(a.character_end_times_seconds) &&
    a.characters.length === a.character_start_times_seconds.length
  );
}

/** Where a provider puts the alignment differs; these are the names seen so far. */
export function findAlignment(result: Record<string, unknown>): CharacterAlignment | null {
  for (const key of ['alignment', 'normalized_alignment', 'timestamps']) {
    if (isAlignment(result[key])) return result[key];
  }
  return null;
}

const round = (sec: number) => Math.round(sec * 1000) / 1000;

/** Characters -> words: a word runs from its first character's start to its last one's end. */
export function wordTimingsFromAlignment(alignment: CharacterAlignment): WordTiming[] {
  const words: WordTiming[] = [];
  let current: { word: string; startSec: number; endSec: number } | null = null;
  alignment.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) {
      if (current) words.push(current);
      current = null;
      return;
    }
    const start = alignment.character_start_times_seconds[i] ?? 0;
    const end = alignment.character_end_times_seconds[i] ?? start;
    if (current) {
      current.word += ch;
      current.endSec = end;
    } else current = { word: ch, startSec: start, endSec: end };
  });
  if (current) words.push(current);
  return words.map((w) => ({
    word: w.word,
    startSec: round(w.startSec),
    endSec: round(Math.max(w.endSec, w.startSec)),
  }));
}

/**
 * Without an alignment: spread the words over the audio by their length -
 * good enough for a progress bar, which is all the app uses them for.
 */
export function estimateWordTimings(text: string, durationSec: number): WordTiming[] {
  const words = text.split(/\s+/).filter(Boolean);
  const total = words.reduce((sum, w) => sum + w.length + 1, 0);
  let at = 0;
  return words.map((word) => {
    const length = ((word.length + 1) / total) * durationSec;
    const timing = { word, startSec: round(at), endSec: round(at + length) };
    at += length;
    return timing;
  });
}

const BITRATES_MPEG1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const SAMPLE_RATES_MPEG1 = [44100, 48000, 32000];

/**
 * Duration of a constant-bitrate MP3 (what ElevenLabs produces): the size of
 * the audio after the ID3 tag over the bitrate of the first frame. null when
 * the file does not start with an MPEG-1 Layer III frame.
 */
export function mp3DurationSec(mp3: Buffer): number | null {
  let offset = 0;
  if (mp3.subarray(0, 3).toString('latin1') === 'ID3' && mp3.length > 10) {
    const size =
      ((mp3[6]! & 0x7f) << 21) |
      ((mp3[7]! & 0x7f) << 14) |
      ((mp3[8]! & 0x7f) << 7) |
      (mp3[9]! & 0x7f);
    offset = 10 + size;
  }
  while (offset + 4 <= mp3.length && !(mp3[offset] === 0xff && (mp3[offset + 1]! & 0xfe) === 0xfa))
    offset++;
  if (offset + 4 > mp3.length) return null;
  const bitrate = BITRATES_MPEG1_L3[mp3[offset + 2]! >> 4];
  const sampleRate = SAMPLE_RATES_MPEG1[(mp3[offset + 2]! >> 2) & 0x3];
  if (!bitrate || !sampleRate) return null;
  return round(((mp3.length - offset) * 8) / (bitrate * 1000));
}

/**
 * A silent CBR MP3 (128 kbps, 44.1 kHz) of about `seconds` - the stand-in
 * voice of local runs without keys.
 */
export function silentMp3(seconds: number): Buffer {
  const frameBytes = 417; // 144 * 128000 / 44100, no padding
  const frame = Buffer.alloc(frameBytes);
  frame.set([0xff, 0xfb, 0x90, 0x64]);
  const frames = Math.max(1, Math.round((seconds * 44100) / 1152));
  return Buffer.concat(Array.from({ length: frames }, () => frame));
}

/** An even alignment for a text read over `seconds` (the mock voice's timestamps). */
export function evenAlignment(text: string, seconds: number): CharacterAlignment {
  const characters = [...text];
  const step = seconds / Math.max(1, characters.length);
  return {
    characters,
    character_start_times_seconds: characters.map((_, i) => round(i * step)),
    character_end_times_seconds: characters.map((_, i) => round((i + 1) * step)),
  };
}
