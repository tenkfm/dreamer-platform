import { z } from 'zod';
import { LensSchema, MediaStatusSchema } from './enums';

/** The dream image as the app shows it. `url` appears once status is ready. */
export const DreamImageSchema = z.object({
  status: MediaStatusSchema,
  /** Full size, 1080 wide (9:16). */
  url: z.string().url().nullable(),
  /** 540 wide - cards (Home, the interpretation header). */
  previewUrl: z.string().url().nullable(),
  /** 270 wide - journal rows. */
  thumbnailUrl: z.string().url().nullable(),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
  /** The newest generation (1, then +1 per regeneration). */
  version: z.number().int().min(1),
});
export type DreamImage = z.infer<typeof DreamImageSchema>;

export const WordTimingSchema = z.object({
  word: z.string(),
  startSec: z.number().min(0),
  endSec: z.number().min(0),
});
export type WordTiming = z.infer<typeof WordTimingSchema>;

/** Voice-over of one lens (GET/POST /v1/dreams/:id/audio?lens=). */
export const DreamAudioSchema = z.object({
  lens: LensSchema,
  status: MediaStatusSchema,
  url: z.string().url().nullable(),
  durationSec: z.number().positive().nullable(),
  /** Per-word timings for the progress bar; empty until ready. */
  wordTimings: z.array(WordTimingSchema),
});
export type DreamAudio = z.infer<typeof DreamAudioSchema>;

/**
 * The dream video: the image with a slow camera move, the voice-over of the
 * main lens and word-by-word captions, 1080x1920 MP4. Made by the server once
 * the image and the voice-over are ready; `pending` until then.
 */
export const DreamVideoSchema = z.object({
  status: MediaStatusSchema,
  url: z.string().url().nullable(),
  durationSec: z.number().positive().nullable(),
  /** The lens read in the video (the main lens, or the one already voiced). */
  lens: LensSchema.nullable(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
export type DreamVideo = z.infer<typeof DreamVideoSchema>;

/** Short audio status inside the dream: `audio.psychology.status`. */
export const AudioSummarySchema = z.object({
  status: MediaStatusSchema,
  url: z.string().url().nullable(),
  durationSec: z.number().positive().nullable(),
});
export type AudioSummary = z.infer<typeof AudioSummarySchema>;

export const AudioQuerySchema = z.object({ lens: LensSchema });
export type AudioQuery = z.infer<typeof AudioQuerySchema>;

export const ShareCardSchema = z.object({
  url: z.string().url(),
  width: z.literal(1080),
  height: z.literal(1920),
});
export type ShareCard = z.infer<typeof ShareCardSchema>;
