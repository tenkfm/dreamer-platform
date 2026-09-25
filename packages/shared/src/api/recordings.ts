import { z } from 'zod';
import { IsoDateTimeSchema, UuidSchema } from './common';

/** Audio the server-side STT fallback accepts (the app records m4a/AAC). */
export const RECORDING_TYPES = [
  'audio/m4a',
  'audio/mp4',
  'audio/aac',
  'audio/mpeg',
  'audio/wav',
  'audio/webm',
] as const;
export const RECORDING_LIMITS = { maxBytes: 20 * 1024 * 1024, maxSeconds: 300 } as const;

/** POST /v1/recordings/upload-url */
export const RecordingUploadRequestSchema = z.object({
  contentType: z.enum(RECORDING_TYPES),
  sizeBytes: z.number().int().positive().max(RECORDING_LIMITS.maxBytes),
});
export type RecordingUploadRequest = z.infer<typeof RecordingUploadRequestSchema>;

export const RecordingUploadSchema = z.object({
  recordingId: UuidSchema,
  /** PUT the file here with the same Content-Type. */
  uploadUrl: z.string().url(),
  expiresAt: IsoDateTimeSchema,
});
export type RecordingUpload = z.infer<typeof RecordingUploadSchema>;

/** POST /v1/recordings/:id/transcribe - the audio is deleted right after. */
export const TranscriptSchema = z.object({ recordingId: UuidSchema, text: z.string() });
export type Transcript = z.infer<typeof TranscriptSchema>;
