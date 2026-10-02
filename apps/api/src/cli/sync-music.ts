import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';
import { MUSIC_BITRATE, MUSIC_PREFIX, MUSIC_SETS } from '../video/music';
import { storageFromEnv } from './storage-from-env';

const run = promisify(execFile);

/*
  Uploads the dream-video music (docs/video.md) to the storage the
  environment points at:
    pnpm --filter @dreamer/api music:sync <dir>
  <dir> holds one folder per set - fear, joy, anxiety, calm, confusion,
  neutral - of MP3s. Every track is made alike first: silence trimmed at both
  ends, loudness matched (EBU R128, -16 LUFS: speech level, so the video's volume is a
  share of the voice's), CBR
  128 kbps stereo without tags, so the worker can tell a track's length from
  its size. A set in storage ends up exactly as its folder: new tracks go up,
  missing ones are deleted (a set without a folder is left alone). The files
  are not in git (about 100 MB).
*/

const SILENCE = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.3';
const PREPARE = [SILENCE, 'areverse', SILENCE, 'areverse', 'loudnorm=I=-16:TP=-1.5:LRA=11'].join(
  ',',
);

async function prepare(source: string, out: string): Promise<Buffer> {
  await run(
    process.env.FFMPEG_PATH ?? 'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      source,
      '-vn',
      '-af',
      PREPARE,
      '-ar',
      '44100',
      '-ac',
      '2',
      '-c:a',
      'libmp3lame',
      '-b:a',
      `${MUSIC_BITRATE / 1000}k`,
      '-map_metadata',
      '-1',
      '-id3v2_version',
      '0',
      '-write_xing',
      '0',
      out,
    ],
    { maxBuffer: 1024 * 1024 },
  );
  return readFile(out);
}

const slug = (file: string) =>
  basename(file, '.mp3')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

export async function syncMusic(dir: string): Promise<void> {
  const storage = storageFromEnv();
  const work = await mkdtemp(join(tmpdir(), 'dreamer-music-sync-'));
  try {
    for (const set of MUSIC_SETS) {
      // No folder: the set is left as it is in storage (an empty folder empties it).
      const listed = await readdir(join(dir, set)).catch(() => null);
      if (!listed) {
        console.log(`${set}: no folder, skipped`);
        continue;
      }
      const files = listed.filter((f) => f.toLowerCase().endsWith('.mp3')).sort();
      const existing = new Set(await storage.list(`${MUSIC_PREFIX}${set}/`));
      const keep = new Set<string>();
      let uploaded = 0;
      for (const file of files) {
        const body = await prepare(join(dir, set, file), join(work, 'track.mp3'));
        const hash = createHash('sha256').update(body).digest('hex').slice(0, 10);
        const key = `${MUSIC_PREFIX}${set}/${slug(file)}-${hash}.mp3`;
        keep.add(key);
        if (existing.has(key)) continue;
        await storage.put(key, body, 'audio/mpeg');
        uploaded++;
      }
      const stale = [...existing].filter((k) => !keep.has(k));
      for (const key of stale) await storage.delete(key);
      console.log(`${set}: ${keep.size} tracks, ${uploaded} uploaded, ${stale.length} removed`);
    }
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

if (require.main === module) {
  const dir = process.argv[2];
  if (!dir) {
    console.error('Usage: music:sync <dir with fear/ joy/ anxiety/ calm/ confusion/ neutral/>');
    process.exit(1);
  }
  syncMusic(dir).catch((error: Error) => {
    console.error(`Music sync failed: ${error.message}`);
    process.exit(1);
  });
}
