/*
  The brand style of every dream image (docs/00): a pastel morning sky, airy
  and soft, never any text in the frame. The interpretation's `imagePrompt`
  is only the scene; this wrapper makes every image look like Dreamer.
*/

export const IMAGE_STYLE_VERSION = 'v1';

const STYLE =
  'Dreamy, airy illustration in soft pastel morning-sky colours - blush pink, powder blue, pale gold, lavender haze. ' +
  'Gentle gradients, soft diffused light, a quiet glow, painterly texture, calm and hopeful mood. ' +
  'Vertical 9:16 composition with open space at the top.';

/** What must never be in the picture - also appended to the prompt for models without a negative prompt. */
export const IMAGE_NEGATIVE =
  'text, letters, words, captions, watermark, logo, signature, frame, border, ' +
  'celebrity or real-person likeness, violence, blood, gore, weapons, nudity, horror, distorted faces';

/** Scene text as the model sees it: at most 600 characters, single line. */
function scene(imagePrompt: string): string {
  return imagePrompt.replace(/\s+/g, ' ').trim().slice(0, 600);
}

export function styledImagePrompt(imagePrompt: string): string {
  return `${STYLE} Scene: ${scene(imagePrompt)}. No text or lettering of any kind. Avoid: ${IMAGE_NEGATIVE}.`;
}

/**
 * The createTask `input` of the configured image model. kie.ai's models take
 * different field names for the format; the known families are mapped, the
 * rest get the common `aspect_ratio`. Verify against the chosen model's page
 * on kie.ai when KIE_IMAGE_MODEL is set (PROGRESS.md, blockers).
 */
export function imageInput(model: string, imagePrompt: string): Record<string, unknown> {
  const prompt = styledImagePrompt(imagePrompt);
  if (/nano-banana/i.test(model)) return { prompt, output_format: 'png', image_size: '9:16' };
  if (/seedream/i.test(model)) return { prompt, image_size: 'portrait_16_9', max_images: 1 };
  // 1K is 940 x 1672 at 9:16 - wide enough for the 1080 slot (never enlarged); 2K and 4K cost more.
  if (/gpt-image/i.test(model)) return { prompt, aspect_ratio: '9:16', resolution: '1K' };
  if (/imagen/i.test(model))
    return { prompt, negative_prompt: IMAGE_NEGATIVE, aspect_ratio: '9:16' };
  return { prompt, aspect_ratio: '9:16' };
}

/** Widths stored per version: the full image and two previews (card, journal row). */
export const IMAGE_WIDTHS = { full: 1080, preview: 540, thumbnail: 270 } as const;
