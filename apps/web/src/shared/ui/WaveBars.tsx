import { cx } from '@/shared/lib/cx';

type WaveBarsProps = {
  count?: number;
  /** Bar size in px. */
  barWidth?: number;
  height: number;
  gap?: number;
  /** Live levels 0..1 (microphone). Without them the bars run their CSS loop. */
  levels?: number[];
  /** Loop running or frozen (voice player paused). */
  playing?: boolean;
  /** Record screen: bars in three alternating strengths; player: one soft blue. */
  tone?: 'record' | 'player';
  justify?: 'center' | 'between';
  className?: string;
};

const RECORD_ALPHA = ['bg-wave/35', 'bg-wave/55', 'bg-wave/75'] as const;
/** Resting heights so a paused player still reads as a waveform. */
const REST = [0.35, 0.6, 0.9, 0.55, 0.75, 1, 0.5, 0.8, 0.4, 0.7, 0.95, 0.45];

/** Waveform bars shared by the recorder and the read-aloud player. */
export function WaveBars({
  count = 24,
  barWidth = 4,
  height,
  gap = 5,
  levels,
  playing = true,
  tone = 'record',
  justify = 'center',
  className,
}: WaveBarsProps) {
  const live = !!levels?.length;
  return (
    <div
      aria-hidden
      className={cx(
        'flex items-center',
        justify === 'between' ? 'justify-between' : 'justify-center',
        className,
      )}
      style={{ gap: justify === 'center' ? gap : undefined, height }}
    >
      {Array.from({ length: count }, (_, i) => {
        const level = live ? Math.max(0.12, levels[i] ?? 0) : null;
        const period = tone === 'record' ? 0.7 + ((i * 7) % 10) * 0.07 : 0.7 + (i % 5) * 0.12;
        const delay = tone === 'record' ? ((i % 10) * 0.05 * 3) % 0.5 : i * 0.05;
        return (
          <span
            key={i}
            className={cx(
              'rounded-full',
              tone === 'record' ? RECORD_ALPHA[i % 3] : 'bg-icon-soft',
              live && 'transition-transform duration-100',
            )}
            style={{
              width: barWidth,
              height,
              transform: `scaleY(${level ?? REST[i % REST.length]})`,
              // Longhands only: React warns when a shorthand and its longhand change together.
              animationName: live ? 'none' : 'bar',
              animationDuration: `${period.toFixed(2)}s`,
              animationTimingFunction: 'ease-in-out',
              animationDelay: `${delay.toFixed(2)}s`,
              animationIterationCount: 'infinite',
              animationPlayState: playing ? 'running' : 'paused',
            }}
          />
        );
      })}
    </div>
  );
}
