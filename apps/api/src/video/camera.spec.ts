import { describe, expect, it } from 'vitest';
import { cameraAt } from './camera';
import { VIDEO_SIZE } from './captions';

const FRAMES = 600;
const shots = (image: { width: number; height: number }) =>
  Array.from({ length: FRAMES }, (_, f) => cameraAt(f / (FRAMES - 1), image, VIDEO_SIZE));

describe('the video camera', () => {
  for (const [name, image] of [
    ['a 9:16 dream image', { width: 1080, height: 1920 }],
    ['a 16:9 tile', { width: 1280, height: 720 }],
    ['a square', { width: 1024, height: 1024 }],
  ] as const)
    it(`always covers the frame: ${name}`, () => {
      for (const at of shots(image)) {
        expect(at.x).toBeLessThanOrEqual(0);
        expect(at.y).toBeLessThanOrEqual(0);
        expect(at.x + at.width).toBeGreaterThanOrEqual(VIDEO_SIZE.width - 1e-6);
        expect(at.y + at.height).toBeGreaterThanOrEqual(VIDEO_SIZE.height - 1e-6);
      }
    });

  it('zooms in steadily, starting and stopping gently', () => {
    const widths = shots({ width: 1080, height: 1920 }).map((at) => at.width);
    const steps = widths.slice(1).map((w, i) => w - widths[i]!);
    expect(steps.every((s) => s >= 0)).toBe(true);
    // The middle moves fastest; the ends barely move - no jolt at the start or the end.
    const middle = steps[Math.floor(steps.length / 2)]!;
    expect(steps[0]!).toBeLessThan(middle / 50);
    expect(steps.at(-1)!).toBeLessThan(middle / 50);
    expect(widths.at(-1)! / widths[0]!).toBeCloseTo(1.28 / 1.04, 5);
  });

  it('moves in fractional pixels, never in whole-pixel jumps', () => {
    const xs = shots({ width: 1080, height: 1920 }).map((at) => at.x);
    const steps = xs.slice(1).map((x, i) => Math.abs(x - xs[i]!));
    expect(Math.max(...steps)).toBeLessThan(1);
    expect(xs.some((x) => !Number.isInteger(x))).toBe(true);
  });
});
