import { describe, expect, it } from 'vitest';
import { imageInput, styledImagePrompt } from './image-style';

describe('image style', () => {
  it('wraps the scene in the brand style and forbids text in the frame', () => {
    const prompt = styledImagePrompt('  A frozen lake\n at sunrise, stairs cut into the ice ');
    expect(prompt).toContain('pastel morning-sky');
    expect(prompt).toContain('Scene: A frozen lake at sunrise, stairs cut into the ice.');
    expect(prompt).toContain('No text or lettering');
    expect(prompt).toMatch(/Avoid: text, letters.*celebrity.*violence/);
  });

  it('caps a runaway scene', () => {
    expect(styledImagePrompt('x'.repeat(5000)).length).toBeLessThan(1400);
  });

  it('asks every model family for a vertical image in its own field', () => {
    expect(imageInput('google/nano-banana', 'lake')).toMatchObject({ image_size: '9:16' });
    expect(imageInput('bytedance/seedream-v4-text-to-image', 'lake')).toMatchObject({
      image_size: 'portrait_16_9',
    });
    expect(imageInput('google/imagen4-fast', 'lake')).toMatchObject({
      aspect_ratio: '9:16',
      negative_prompt: expect.any(String),
    });
    expect(imageInput('some/new-model', 'lake')).toEqual({
      prompt: expect.any(String),
      aspect_ratio: '9:16',
    });
  });
});
