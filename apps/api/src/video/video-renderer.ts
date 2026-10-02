import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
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

/**
 * Burns a dream video with ffmpeg: the image with a slow Ken Burns move (zoom
 * in, a gentle drift), the voice-over, and word-by-word captions in the
 * middle, over quiet background music when there is some. 1080x1920,
 * H.264 + AAC, faststart - plays inline on iOS.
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
      await writeFile(join(dir, 'image'), input.image);
      await writeFile(join(dir, 'voice.mp3'), input.audio);
      await writeFile(join(dir, 'captions.ass'), captionsAss(input.words, durationSec));
      const { width, height } = VIDEO_SIZE;
      // zoompan on a 2x source is smooth; on the frame size it judders by a pixel per step.
      const camera = [
        `scale=${width * 2}:${height * 2}:force_original_aspect_ratio=increase`,
        `crop=${width * 2}:${height * 2}`,
        `zoompan=z='1+0.14*on/${frames}':x='iw/2-(iw/zoom/2)+iw*0.03*sin(on/${frames}*PI)':y='ih/2-(ih/zoom/2)-ih*0.02*on/${frames}':d=${frames}:s=${width}x${height}:fps=${FPS}`,
        // A soft vignette and a touch less brightness: white words stay readable on a pale sky.
        'vignette=PI/5',
        'eq=brightness=-0.03',
        `ass=captions.ass:fontsdir=${FONTS_DIR}`,
        'format=yuv420p',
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
      const args = [
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-i',
        'image',
        '-i',
        'voice.mp3',
        ...musicInput,
        '-filter_complex',
        `[0:v]${camera}[v]${audioGraph}`,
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
      const started = Date.now();
      await this.ffmpeg(args, dir);
      this.logger.log(`Video rendered: ${durationSec}s in ${Date.now() - started} ms`);
      return { mp4: await readFile(join(dir, 'out.mp4')), durationSec };
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  private ffmpeg(args: string[], cwd: string): Promise<void> {
    return new Promise((ok, fail) => {
      const child = spawn(this.config.get('FFMPEG_PATH'), args, { cwd });
      let stderr = '';
      child.stderr.on(
        'data',
        (chunk: Buffer) => (stderr = (stderr + chunk.toString()).slice(-2000)),
      );
      // A stuck render must not hold the worker forever.
      const timer = setTimeout(() => child.kill('SIGKILL'), 5 * 60_000);
      child.on('error', (error) => {
        clearTimeout(timer);
        fail(error);
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        if (code === 0) ok();
        else
          fail(new Error(`ffmpeg exited with ${code}: ${stderr.trim().split('\n').pop() ?? ''}`));
      });
    });
  }
}
