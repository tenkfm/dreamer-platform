import type { Lens } from '@dreamer/shared/web';
import { lensTitle } from '@/entities/lens';
import { track } from '@/shared/lib/analytics';
import { formatDuration } from '@/shared/lib/format';
import { useSpeech } from '@/shared/lib/use-speech';
import { HeadphonesIcon, PauseIcon, PlayIcon, WaveBars } from '@/shared/ui';

/**
 * Read-aloud of the main interpretation (docs/03): play / pause with a pulsing
 * ring, waveform that moves only while speaking, progress over the read-out,
 * and "Playing" / "Paused" / duration at the end. A new lens resets it.
 */
export function VoicePlayer({
  text,
  lens,
  durationSeconds,
}: {
  text: string;
  lens: Lens;
  durationSeconds: number;
}) {
  const speech = useSpeech(text, { durationSeconds });
  const playing = speech.status === 'playing';
  const trailing = playing
    ? 'Playing'
    : speech.status === 'paused'
      ? 'Paused'
      : formatDuration(durationSeconds);

  return (
    <div className="flex items-center gap-3 rounded-full bg-white/60 py-2 pl-2 pr-3">
      <button
        type="button"
        aria-label={
          playing ? 'Pause voice reading' : `Listen to the ${lensTitle(lens)} interpretation`
        }
        aria-pressed={playing}
        onClick={() => {
          if (!playing && speech.status !== 'paused') track('read_aloud_played', { lens });
          speech.toggle();
        }}
        className="press relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cta text-white shadow-cta-sm"
      >
        {playing && (
          <span
            aria-hidden
            className="absolute -inset-1.5 rounded-full border-[1.5px] border-[rgb(var(--cta-shadow)/0.35)] [animation:breathe2_1.8s_ease-in-out_infinite]"
          />
        )}
        {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} className="ml-0.5 shrink-0" />}
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <WaveBars
          count={24}
          barWidth={3}
          height={26}
          tone="player"
          justify="between"
          playing={playing}
          className={
            playing
              ? 'opacity-100 transition-opacity duration-[400ms]'
              : 'opacity-[0.55] transition-opacity duration-[400ms]'
          }
        />
        <div
          role="progressbar"
          aria-label="Reading progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(speech.progress * 100)}
          className="h-[3px] overflow-hidden rounded-full bg-line/[0.18]"
        >
          <div
            className="h-full rounded-full bg-cta transition-[width] duration-100 ease-linear"
            style={{ width: `${speech.progress * 100}%` }}
          />
        </div>
      </div>

      <span
        className="flex shrink-0 items-center gap-[5px] text-label font-medium text-ink-3"
        aria-live="polite"
      >
        <HeadphonesIcon size={16} />
        <span className="min-w-[44px] tabular-nums">{trailing}</span>
      </span>
    </div>
  );
}
