import { loadImage } from '@napi-rs/canvas';
import { describe, expect, it } from 'vitest';
import { brandMark } from './brand-mark';
import { VIDEO_SIZE } from './captions';

describe('the brand mark', () => {
  it('is a transparent PNG that fits the frame, drawn once', async () => {
    const png = await brandMark();
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    const image = await loadImage(png);
    expect(image.width).toBeGreaterThan(300);
    expect(image.width).toBeLessThan(VIDEO_SIZE.width * 0.7);
    expect(image.height).toBeLessThan(120);
    expect(await brandMark()).toBe(png);
  });
});
