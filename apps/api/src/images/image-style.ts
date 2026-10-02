import { EMOTIONS, type Emotion } from '@dreamer/shared';

/*
  The brand style of every dream image (docs/00): pastel, airy and soft, never
  any text in the frame - with a mood that follows the feelings of the dream.
  The interpretation's `imagePrompt` is only the scene; this wrapper makes
  every image look like Dreamer.
*/

export const IMAGE_STYLE_VERSION = 'v2';

/** What every dream image shares: the Dreamer look and a subject that reads in a small frame. */
const BASE =
  'Dreamy, painterly illustration in the Dreamer look: a soft pastel palette, gentle gradients, diffused light, painterly texture. ' +
  'Vertical 9:16 composition; the main subject is large and clear. ' +
  'Any people are adults, seen whole or from behind, never a close-up of a face.';

/** Without feelings marked: the brand's calm, hopeful morning. */
const NEUTRAL_MOOD =
  'Calm and hopeful mood in soft pastel morning-sky colours - blush pink, powder blue, pale gold, lavender haze, a quiet glow.';

/**
 * The mood of the picture follows the feelings the dreamer marked (Details
 * screen). Several marked: their moods are blended in one prompt.
 */
export const EMOTION_MOODS: Record<Emotion, string> = {
  calm: 'serene mood - still air, mirror-like reflections, powder blue and blush tones, a balanced symmetric composition, wide open space, morning light',
  joy: 'joyful mood - warm golden sunlight, brighter pastels (peach, butter yellow, fresh mint), soft light flares, petals or sparkles drifting upward, an uplifting composition',
  anxiety:
    'restless mood - hazy amber and dusty rose light, wind-swept elements, a slightly tilted composition, scattered shapes and swirling air, tension that stays soft, never harsh',
  confusion:
    'surreal, disorienting mood - impossible geometry, repeating and mirrored shapes, things floating out of place, lavender fog and layered translucent planes, like an Escher dream in pastel',
  fear: 'uneasy twilight mood - deeper indigo, violet and slate tones, long soft shadows and drifting mist, a single warm light holding back the dark, eerie and atmospheric but never horror or gore',
};

/** The mood sentence for the marked feelings, in a stable order. */
export function moodOf(emotions: readonly Emotion[] = []): string {
  const marked = EMOTIONS.filter((e) => emotions.includes(e));
  if (marked.length === 0) return NEUTRAL_MOOD;
  if (marked.length === 1) return `A ${EMOTION_MOODS[marked[0]!]}.`;
  return `The mood blends several feelings at once: ${marked.map((e) => EMOTION_MOODS[e]).join('; and ')}.`;
}

/** What must never be in the picture - also appended to the prompt for models without a negative prompt. */
export const IMAGE_NEGATIVE =
  'text, letters, words, captions, watermark, logo, signature, frame, border, ' +
  'celebrity or real-person likeness, violence, blood, gore, weapons, nudity, horror, distorted faces';

/** Scene text as the model sees it: at most 600 characters, single line. */
function scene(imagePrompt: string): string {
  return imagePrompt.replace(/\s+/g, ' ').trim().slice(0, 600);
}

export function styledImagePrompt(imagePrompt: string, emotions: readonly Emotion[] = []): string {
  return `${BASE} ${moodOf(emotions)} Scene: ${scene(imagePrompt)}. No text or lettering of any kind. Avoid: ${IMAGE_NEGATIVE}.`;
}

/**
 * The createTask `input` of the configured image model. kie.ai's models take
 * different field names for the format; the known families are mapped, the
 * rest get the common `aspect_ratio`. Verify against the chosen model's page
 * on kie.ai when KIE_IMAGE_MODEL is set (PROGRESS.md, blockers).
 */
export function imageInput(
  model: string,
  imagePrompt: string,
  emotions: readonly Emotion[] = [],
): Record<string, unknown> {
  const prompt = styledImagePrompt(imagePrompt, emotions);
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
