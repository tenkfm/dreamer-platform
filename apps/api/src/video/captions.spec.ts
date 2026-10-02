import { describe, expect, it } from 'vitest';
import { captionsAss } from './captions';

describe('captionsAss', () => {
  const words = [
    { word: 'Endless', startSec: 0.1, endSec: 0.6 },
    { word: 'stairs{\\b1}', startSec: 0.9, endSec: 1.4 },
    { word: ' ', startSec: 1.4, endSec: 1.5 },
    { word: 'again.', startSec: 1.6, endSec: 2.1 },
  ];
  const ass = captionsAss(words, 3);
  const events = ass.split('\n').filter((l) => l.startsWith('Dialogue: 0,'));

  it('shows one spoken word at a time, held until the next one starts', () => {
    expect(events).toHaveLength(3);
    expect(events[0]).toMatch(/^Dialogue: 0,0:00:00\.10,0:00:00\.90,Word,/);
    expect(events[1]).toMatch(/^Dialogue: 0,0:00:00\.90,0:00:01\.60,Word,/);
    // The last word lingers a moment, within the video.
    expect(events[2]).toMatch(/^Dialogue: 0,0:00:01\.60,0:00:02\.70,Word,/);
  });

  it('keeps ASS markup out of the words and sets the frame and the mark', () => {
    expect(events[1]).toMatch(/\}stairsb1$/);
    expect(ass).toContain('PlayResX: 1080');
    expect(ass).toContain('PlayResY: 1920');
    expect(ass).toMatch(/Style: Word,Cormorant Garamond/);
    expect(ass).toContain('Dialogue: 1,0:00:00.00,0:00:03.00,Mark,,0,0,0,,Dreamer');
  });
});
