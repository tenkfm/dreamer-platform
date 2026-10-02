import { z } from 'zod';

/*
  The voices the voice-over can be read in (Settings -> Voice). The catalog
  lives in the API; the app filters it by gender and plays each preview.
*/

export const VOICE_GENDERS = ['male', 'female', 'neutral'] as const;
export const VoiceGenderSchema = z.enum(VOICE_GENDERS);
export type VoiceGender = z.infer<typeof VoiceGenderSchema>;

export const VoiceSchema = z.object({
  /** "clint" - what PATCH /v1/me { voice } takes. */
  id: z.string(),
  /** "Clint" */
  name: z.string(),
  gender: VoiceGenderSchema,
  /** "american", "british" */
  accent: z.string(),
  /** "Deep, intimate baritone" */
  description: z.string(),
  /** The voice reading a short dream line (MP3); null while it is being made. */
  previewUrl: z.string().url().nullable(),
  isDefault: z.boolean(),
});
export type Voice = z.infer<typeof VoiceSchema>;

/** GET /v1/voices */
export const VoiceListSchema = z.object({
  items: z.array(VoiceSchema),
  defaultVoiceId: z.string(),
});
export type VoiceList = z.infer<typeof VoiceListSchema>;
