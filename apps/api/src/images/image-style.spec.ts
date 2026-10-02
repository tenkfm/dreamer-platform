import { describe, expect, it } from 'vitest';
import { EMOTION_MOODS, imageInput, moodOf, styledImagePrompt } from './image-style';

describe('image style', () => {
  it('wraps the scene in the brand style and forbids text in the frame', () => {
    const prompt = styledImagePrompt('  A frozen lake\n at sunrise, stairs cut into the ice ');
    expect(prompt).toContain('pastel morning-sky');
    expect(prompt).toContain('Scene: A frozen lake at sunrise, stairs cut into the ice.');
    expect(prompt).toContain('No text or lettering');
    expect(prompt).toMatch(/Avoid: text, letters.*celebrity.*violence/);
  });

  it('caps a runaway scene', () => {
    expect(
      styledImagePrompt('x'.repeat(5000), ['fear', 'joy', 'anxiety', 'calm', 'confusion']).length,
    ).toBeLessThan(2400);
  });

  it('takes its mood from the feelings of the dream, blending several', () => {
    expect(moodOf([])).toContain('pastel morning-sky');
    expect(moodOf(['confusion'])).toBe(`A ${EMOTION_MOODS.confusion}.`);
    const mixed = moodOf(['confusion', 'anxiety']);
    expect(mixed).toMatch(/^The mood blends several feelings at once: /);
    // A stable order (the EMOTIONS list), whatever order they were marked in.
    expect(mixed.indexOf('restless')).toBeLessThan(mixed.indexOf('surreal'));
    expect(styledImagePrompt('a lake', ['fear'])).toContain('uneasy twilight mood');
    expect(imageInput('gpt-image-2-text-to-image', 'a lake', ['joy']).prompt).toContain(
      'joyful mood',
    );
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
    expect(imageInput('gpt-image-2-text-to-image', 'lake')).toEqual({
      prompt: expect.any(String),
      aspect_ratio: '9:16',
      resolution: '1K',
    });
    expect(imageInput('some/new-model', 'lake')).toEqual({
      prompt: expect.any(String),
      aspect_ratio: '9:16',
    });
  });
});

describe('moderated', () => {
  const base = { taskId: 't', resultUrls: [], result: {}, failCode: null, failMsg: null };
  it('reads a policy refusal or an NSFW flag', async () => {
    const { moderated } = await import('./dream-image.service');
    expect(moderated({ ...base, state: 'fail', failMsg: 'Content policy violation' })).toBe(true);
    expect(moderated({ ...base, state: 'fail', failCode: '500', failMsg: 'Internal error' })).toBe(
      false,
    );
    expect(
      moderated({ ...base, state: 'success', result: { has_nsfw_concepts: [false, true] } }),
    ).toBe(true);
    expect(moderated({ ...base, state: 'success', result: { resultUrls: ['x'] } })).toBe(false);
  });
});
