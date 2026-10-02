/**
 * Where files live (Cloudflare R2 in production). Everything a user owns is
 * stored under `users/<userId>/`, so deleting an account removes one prefix.
 */
export interface ObjectStorage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
  /** Deletes every object under the prefix; returns how many. */
  deletePrefix(prefix: string): Promise<number>;
  list(prefix: string): Promise<string[]>;
  /** A URL the app can GET (public base URL, or a signed one). */
  url(key: string): Promise<string>;
  /**
   * A URL the app can PUT an upload to, valid `ttlSec`. With `sizeBytes` the
   * length is part of the signature: a bigger file is refused by the store.
   */
  presignPut(key: string, contentType: string, ttlSec: number, sizeBytes?: number): Promise<string>;
  /** A short-lived signed GET, even when the bucket has a public domain (private files). */
  presignGet(key: string, ttlSec: number): Promise<string>;
}

export const OBJECT_STORAGE = Symbol('OBJECT_STORAGE');

/** cleanup queue job: delete every object under a user's prefix (a deleted dream's files). */
export const DELETE_PREFIX_JOB = 'delete-prefix';
export interface DeletePrefixJob {
  prefix: string;
}

/** Object keys - one place, so the per-user prefix rule cannot be broken by accident. */
export const storageKeys = {
  userPrefix: (userId: string) => `users/${userId}/`,
  dreamPrefix: (userId: string, dreamId: string) => `users/${userId}/dreams/${dreamId}/`,
  dreamImage: (userId: string, dreamId: string, version: number, ext = 'webp') =>
    `users/${userId}/dreams/${dreamId}/image-v${version}.${ext}`,
  /** A smaller copy of an image, next to it: image-v1.webp -> image-v1-540.webp. */
  imageVariant: (key: string, width: number) => key.replace(/(\.\w+)$/, `-${width}$1`),
  dreamAudio: (userId: string, dreamId: string, lens: string, textHash: string) =>
    `users/${userId}/dreams/${dreamId}/audio-${lens}-${textHash.slice(0, 12)}.mp3`,
  /** `hash` of what the video is made of: a new image or voice-over is a new file. */
  dreamVideo: (userId: string, dreamId: string, hash: string) =>
    `users/${userId}/dreams/${dreamId}/video-${hash}.mp4`,
  /** `hash` of what is on the card: a new title or image is a new file. */
  shareCard: (userId: string, dreamId: string, hash: string) =>
    `users/${userId}/dreams/${dreamId}/share-card-${hash}.png`,
  /**
   * Outside users/: R2 lifecycle rules match a key prefix only, and a file
   * uploaded but never transcribed must expire on its own (1 day on
   * `recordings/`). Account deletion clears this prefix as well.
   */
  recordingPrefix: (userId: string) => `recordings/${userId}/`,
  recording: (userId: string, recordingId: string, ext: string) =>
    `recordings/${userId}/${recordingId}.${ext}`,
  library: (slug: string) => `library/${slug}.webp`,
};
