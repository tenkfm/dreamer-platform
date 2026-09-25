import { describe, expect, it } from 'vitest';
import {
  estimateWordTimings,
  evenAlignment,
  findAlignment,
  mp3DurationSec,
  silentMp3,
  wordTimingsFromAlignment,
} from './timings';

describe('voice timings', () => {
  it('turns the character alignment into words', () => {
    const alignment = {
      characters: [...'Hi you.'],
      character_start_times_seconds: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6],
      character_end_times_seconds: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7],
    };
    expect(wordTimingsFromAlignment(alignment)).toEqual([
      { word: 'Hi', startSec: 0, endSec: 0.2 },
      { word: 'you.', startSec: 0.3, endSec: 0.7 },
    ]);
  });

  it('finds the alignment under the names providers use', () => {
    const a = evenAlignment('a b', 1);
    expect(findAlignment({ alignment: a })).toBe(a);
    expect(findAlignment({ normalized_alignment: a })).toBe(a);
    expect(findAlignment({ resultUrls: [] })).toBeNull();
  });

  it('estimates timings over the duration when there is no alignment', () => {
    const timings = estimateWordTimings('one three five', 3);
    expect(timings.map((t) => t.word)).toEqual(['one', 'three', 'five']);
    expect(timings[0]!.startSec).toBe(0);
    expect(timings.at(-1)!.endSec).toBeCloseTo(3, 2);
  });

  it('reads the duration of a CBR mp3, after an ID3 tag too', () => {
    const mp3 = silentMp3(10);
    expect(mp3DurationSec(mp3)).toBeCloseTo(10, 0);
    const id3 = Buffer.concat([
      Buffer.from([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 10]),
      Buffer.alloc(10),
      mp3,
    ]);
    expect(mp3DurationSec(id3)).toBeCloseTo(10, 0);
    expect(mp3DurationSec(Buffer.from('not audio'))).toBeNull();
  });
});
