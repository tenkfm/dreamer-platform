import { describe, expect, it } from 'vitest';
import { chooseTrack, musicOffset, type MusicSet } from './music';

const library: Partial<Record<MusicSet, string[]>> = {
  calm: ['music/calm/a.mp3', 'music/calm/b.mp3', 'music/calm/c.mp3'],
  fear: ['music/fear/a.mp3'],
  neutral: ['music/neutral/a.mp3'],
};
const tracks = (set: MusicSet) => library[set] ?? [];
const seeds = Array.from({ length: 200 }, (_, i) => `video-${i}`);

describe('music of a dream video', () => {
  it('comes from the dream’s feelings, one of them at random when there are several', () => {
    const picked = new Set(seeds.map((s) => chooseTrack(s, ['calm', 'fear'], tracks)));
    expect(picked).toEqual(
      new Set(['music/calm/a.mp3', 'music/calm/b.mp3', 'music/calm/c.mp3', 'music/fear/a.mp3']),
    );
  });

  it('is neutral for no feelings or a feeling without music, none for no music at all', () => {
    expect(chooseTrack('x', [], tracks)).toBe('music/neutral/a.mp3');
    expect(chooseTrack('x', ['joy'], tracks)).toBe('music/neutral/a.mp3');
    expect(chooseTrack('x', ['joy'], () => [])).toBeNull();
  });

  it('is the same for the same seed (a retried render)', () => {
    expect(chooseTrack('seed', ['calm'], tracks)).toBe(chooseTrack('seed', ['calm'], tracks));
    expect(musicOffset('seed', 200, 40)).toEqual(musicOffset('seed', 200, 40));
  });

  it('starts at a random place that keeps the video inside the track', () => {
    const offsets = seeds.map((s) => musicOffset(s, 100, 40));
    for (const o of offsets) {
      expect(o.loop).toBe(false);
      expect(o.offsetSec).toBeGreaterThanOrEqual(0);
      expect(o.offsetSec).toBeLessThanOrEqual(100 - 40 - 3);
    }
    expect(new Set(offsets.map((o) => o.offsetSec)).size).toBeGreaterThan(100);
  });

  it('plays a short track from the start, on repeat when shorter than the video', () => {
    expect(musicOffset('s', 30, 40)).toEqual({ offsetSec: 0, loop: true });
    expect(musicOffset('s', 42, 40)).toEqual({ offsetSec: 0, loop: false });
  });
});
