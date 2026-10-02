import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setImmediate as nextTick } from 'node:timers/promises';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { BRAND_MARK_BOTTOM, brandMark } from './brand-mark';
import { cameraAt } from './camera';
import { VIDEO_SIZE, captionsAss, type TimedWord } from './captions';
import type { MusicCut } from './music';

/** apps/api/assets/fonts, from src/video (dev) and dist/video (build) alike. */
const FONTS_DIR = resolve(__dirname, '../../assets/fonts');
const FPS = 30;
/** A breath of silence after the last word, so the video does not stop mid-syllable. */
export const VIDEO_TAIL_SEC = 0.8;
const MUSIC_FADE_IN_SEC = 1;
const MUSIC_FADE_OUT_SEC = 1.5;

export interface VideoInput {
  /** The dream image (WebP/PNG/JPEG), ideally 9:16. */
  image: Buffer;
  /** The voice-over (MP3). */
  audio: Buffer;
  words: TimedWord[];
  /** Length of the voice-over. */
  audioSec: number;
  /** Background music under the voice, at `volume` (0-1). */
  music?: MusicCut & { volume: number };
}

type Write = (chunk: Buffer) => Promise<void>;

/**
 * Makes a dream video: the image with a slow Ken Burns move (camera.ts), the
 * voice-over, word-by-word captions in the middle, over quiet background
 * music when there is some. Skia draws every frame - in fractional pixels, so
 * the move is smooth - and pipes it to ffmpeg, which adds the vignette, burns
 * the captions (libass), mixes the sound and encodes. 1080x1920, H.264 + AAC,
 * faststart - plays inline on iOS.
 */
@Injectable()
export class VideoRenderer {
  private readonly logger = new Logger(VideoRenderer.name);

  constructor(private readonly config: AppConfigService) {}

  async render(input: VideoInput): Promise<{ mp4: Buffer; durationSec: number }> {
    const dir = await mkdtemp(join(tmpdir(), 'dreamer-video-'));
    try {
      const durationSec = Math.round((input.audioSec + VIDEO_TAIL_SEC) * 100) / 100;
      const frames = Math.ceil(durationSec * FPS);
      await writeFile(join(dir, 'voice.mp3'), input.audio);
      await writeFile(join(dir, 'captions.ass'), captionsAss(input.words, durationSec));
      await writeFile(join(dir, 'mark.png'), await brandMark());
      const { width, height } = VIDEO_SIZE;
      const look = [
        // A soft vignette and a touch less brightness: white words stay readable on a pale sky.
        'vignette=PI/5',
        'eq=brightness=-0.03',
        `ass=captions.ass:fontsdir=${FONTS_DIR}`,
      ].join(',');
      const music = input.music && input.music.volume > 0 ? input.music : null;
      // The voice runs on into silence (apad) and the music, cut to the video's length, sets the end.
      const audioGraph = music
        ? `;[2:a]atrim=duration=${durationSec},asetpts=PTS-STARTPTS,volume=${music.volume},` +
          `afade=t=in:st=0:d=${MUSIC_FADE_IN_SEC},` +
          `afade=t=out:st=${Math.max(0, durationSec - MUSIC_FADE_OUT_SEC)}:d=${MUSIC_FADE_OUT_SEC}[m];` +
          `[1:a]apad[vo];[vo][m]amix=inputs=2:duration=shortest:normalize=0[a]`
        : '';
      const musicInput = music
        ? [
            ...(music.loop ? ['-stream_loop', '-1'] : []),
            '-ss',
            String(music.offsetSec),
            '-i',
            music.path,
          ]
        : [];
      // Inputs: 0 frames, 1 voice, 2 music when there is some, then the mark.
      const markInput = music ? 3 : 2;
      const args = [
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgba',
        '-s',
        `${width}x${height}`,
        '-r',
        String(FPS),
        '-i',
        'pipe:0',
        '-i',
        'voice.mp3',
        ...musicInput,
        '-loop',
        '1',
        '-i',
        'mark.png',
        '-filter_complex',
        // The mark goes over the vignette, like the captions: crisp and white.
        `[0:v]${look}[base];[${markInput}:v]format=rgba[mark];` +
          `[base][mark]overlay=x=(W-w)/2:y=H-h-${BRAND_MARK_BOTTOM}:shortest=1,format=yuv420p[v]` +
          audioGraph,
        '-map',
        '[v]',
        '-map',
        music ? '[a]' : '1:a',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '22',
        '-r',
        String(FPS),
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-t',
        String(durationSec),
        '-movflags',
        '+faststart',
        'out.mp4',
      ];
      const image = await loadImage(input.image);
      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      // "high" is three times slower and looks the same: the image is scaled up, not down.
      ctx.imageSmoothingQuality = 'medium';
      const drawFrames = async (write: Write) => {
        for (let frame = 0; frame < frames; frame++) {
          const at = cameraAt(frame / Math.max(1, frames - 1), image, VIDEO_SIZE);
          ctx.drawImage(image, at.x, at.y, at.width, at.height);
          await write(canvas.data());
          // Each frame is a few ms of synchronous drawing: let the worker's other jobs breathe.
          await nextTick();
        }
      };
      const started = Date.now();
      await this.ffmpeg(args, dir, drawFrames);
      this.logger.log(`Video rendered: ${durationSec}s in ${Date.now() - started} ms`);
      return { mp4: await readFile(join(dir, 'out.mp4')), durationSec };
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  /** Runs ffmpeg; `feed` writes its stdin (the frames), with backpressure. */
  private ffmpeg(
    args: string[],
    cwd: string,
    feed: (write: Write) => Promise<void>,
  ): Promise<void> {
    return new Promise((ok, fail) => {
      const child = spawn(this.config.get('FFMPEG_PATH'), args, {
        cwd,
        stdio: ['pipe', 'ignore', 'pipe'],
      });
      let stderr = '';
      child.stderr.on(
        'data',
        (chunk: Buffer) => (stderr = (stderr + chunk.toString()).slice(-2000)),
      );
      // A stuck render must not hold the worker forever.
      const timer = setTimeout(() => child.kill('SIGKILL'), 5 * 60_000);
      const exited = once(child, 'close');
      // EPIPE when ffmpeg stops early: its exit code and stderr say why.
      child.stdin.on('error', () => undefined);
      const write: Write = async (chunk) => {
        if (child.exitCode !== null || child.stdin.destroyed) throw new Error('ffmpeg stopped');
        if (!child.stdin.write(chunk)) await Promise.race([once(child.stdin, 'drain'), exited]);
      };
      // A drawing failure must fail the render, not leave ffmpeg a short video to finish.
      let feedError: Error | null = null;
      feed(write).then(
        () => child.stdin.end(),
        (error: Error) => {
          feedError = error;
          child.kill('SIGKILL');
        },
      );
      child.on('error', (error) => {
        clearTimeout(timer);
        fail(error);
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        const ffmpegError = () =>
          new Error(`ffmpeg exited with ${code}: ${stderr.trim().split('\n').pop() ?? ''}`);
        // ffmpeg's own failure says more than the "ffmpeg stopped" the frames then ran into.
        if (code !== 0 && code !== null) fail(ffmpegError());
        else if (feedError) fail(feedError);
        else if (code === 0) ok();
        else fail(ffmpegError());
      });
    });
  }
}
