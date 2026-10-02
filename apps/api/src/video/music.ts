import { createHash } from 'node:crypto';
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { EMOTIONS, type Emotion } from '@dreamer/shared';
import { OBJECT_STORAGE, type ObjectStorage } from '../storage/object-storage';

/*
  Background music of the dream video: a set of tracks per emotion in storage
  (music/<set>/<name>-<sha>.mp3, uploaded by `pnpm music:sync`), "neutral" for
  a dream without feelings. The sync script makes every track alike - loudness
  matched, silence trimmed, CBR 128 kbps without tags - so a track's length is
  its size, and one volume fits them all.
*/

export const MUSIC_SETS = [...EMOTIONS, 'neutral'] as const;
export type MusicSet = (typeof MUSIC_SETS)[number];
export const MUSIC_PREFIX = 'music/';
/** The sync script's bitrate: bytes * 8 / bitrate = seconds. */
export const MUSIC_BITRATE = 128_000;
/** Keep clear of a track's last seconds: endings slow down and ring out. */
const END_MARGIN_SEC = 3;
/** A storage listing is reused this long; a new upload shows up within it. */
const LIST_TTL_MS = 10 * 60_000;

export interface MusicCut {
  /** The track on local disk. */
  path: string;
  /** Where in the track the video's music starts. */
  offsetSec: number;
  /** The track is shorter than the video: play it on repeat. */
  loop: boolean;
}

/** Numbers in [0, 1) from a seed: random across dreams, the same on every retry of one render. */
function draws(seed: string): number[] {
  const digest = createHash('sha256').update(seed).digest();
  return [0, 4, 8].map((at) => digest.readUInt32BE(at) / 2 ** 32);
}

/**
 * The track of a video: a set from the dream's feelings (one of them at
 * random when there are several), "neutral" for none or an empty set, then a
 * track of that set. Null when there is no music at all.
 */
export function chooseTrack(
  seed: string,
  emotions: readonly Emotion[],
  tracks: (set: MusicSet) => readonly string[],
): string | null {
  const [pickSet, pickTrack] = draws(seed) as [number, number, number];
  const felt = MUSIC_SETS.filter((s) => (emotions as readonly string[]).includes(s));
  const sets = felt.filter((s) => tracks(s).length > 0);
  const set = sets.length > 0 ? sets[Math.floor(pickSet * sets.length)]! : 'neutral';
  const keys = [...tracks(set)].sort();
  return keys.length > 0 ? keys[Math.floor(pickTrack * keys.length)]! : null;
}

/** A random start that leaves the whole video inside the track; 0 and a loop when it is shorter. */
export function musicOffset(
  seed: string,
  trackSec: number,
  videoSec: number,
): { offsetSec: number; loop: boolean } {
  const room = trackSec - videoSec - END_MARGIN_SEC;
  if (room <= 0) return { offsetSec: 0, loop: trackSec < videoSec };
  const [, , pickOffset] = draws(seed) as [number, number, number];
  return { offsetSec: Math.round(pickOffset * room * 100) / 100, loop: false };
}

/** Lists the sets in storage and keeps the tracks it plays on the worker's disk. */
@Injectable()
export class MusicLibrary {
  private readonly logger = new Logger(MusicLibrary.name);
  private listing: { at: number; bySet: Map<MusicSet, string[]> } | null = null;
  private readonly dir = join(tmpdir(), 'dreamer-music');

  constructor(@Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage) {}

  private async sets(): Promise<Map<MusicSet, string[]>> {
    if (this.listing && Date.now() - this.listing.at < LIST_TTL_MS) return this.listing.bySet;
    const bySet = new Map<MusicSet, string[]>();
    for (const set of MUSIC_SETS)
      bySet.set(
        set,
        (await this.storage.list(`${MUSIC_PREFIX}${set}/`)).filter((k) => k.endsWith('.mp3')),
      );
    this.listing = { at: Date.now(), bySet };
    return bySet;
  }

  /** The track file on disk, downloaded once: keys carry a content hash, so a copy never goes stale. */
  private async local(key: string): Promise<{ path: string; bytes: number } | null> {
    const path = join(this.dir, key.replace(/\//g, '_'));
    const cached = await stat(path).catch(() => null);
    if (cached) return { path, bytes: cached.size };
    const body = await this.storage.get(key);
    if (!body) return null;
    await mkdir(this.dir, { recursive: true });
    // Written aside and renamed: a crash mid-write never leaves half a track behind.
    const partial = `${path}.${process.pid}.part`;
    await writeFile(partial, body);
    await rename(partial, path);
    return { path, bytes: body.length };
  }

  /** The music of one video, or null - a video is never held back for want of music. */
  async cut(
    seed: string,
    emotions: readonly Emotion[],
    videoSec: number,
  ): Promise<MusicCut | null> {
    try {
      const bySet = await this.sets();
      const key = chooseTrack(seed, emotions, (set) => bySet.get(set) ?? []);
      if (!key) return null;
      const file = await this.local(key);
      if (!file) return null;
      const trackSec = (file.bytes * 8) / MUSIC_BITRATE;
      return { path: file.path, ...musicOffset(seed, trackSec, videoSec) };
    } catch (error) {
      this.logger.warn(`No music for a video: ${(error as Error).message}`);
      return null;
    }
  }
}
