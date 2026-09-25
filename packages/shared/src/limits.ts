/** Hard limits enforced by the API and pre-checked by the web app. */
export const LIMITS = {
  /** A voice recording stops by itself after this long. */
  recordingMaxSeconds: 5 * 60,
  recordingMaxBytes: 20 * 1024 * 1024,
  transcriptMaxLength: 6000,
  notesMaxLength: 4000,
} as const;
