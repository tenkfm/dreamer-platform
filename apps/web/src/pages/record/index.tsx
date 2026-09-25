import { useState } from 'react';
import { RecordingPill, TypeInsteadSheet, useDreamCapture } from '@/features/record';
import { paths } from '@/shared/config/paths';
import { useTransitionNavigate } from '@/shared/lib/navigation';
import {
  CheckIcon,
  CloseIcon,
  Enter,
  GlassIconButton,
  KeyboardIcon,
  MicIcon,
  Orb,
  PrimaryButton,
  Screen,
  ScreenHeader,
  Spacer,
  WaveBars,
} from '@/shared/ui';

/** 08 Record - tell the dream; live waveform, timer and transcript. */
export function RecordPage() {
  const capture = useDreamCapture();
  const go = useTransitionNavigate();
  const [typing, setTyping] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const done = async () => {
    setFinishing(true);
    setError(null);
    try {
      await capture.finish();
      go(paths.details, 'fade');
    } catch {
      setError('We couldn’t save the recording. Check your connection and try again.');
      setFinishing(false);
    }
  };

  const recording = capture.mode === 'live' || capture.mode === 'demo';

  return (
    <Screen className="pb-screen-bottom">
      <ScreenHeader
        left={
          <GlassIconButton
            label="Cancel recording"
            icon={<CloseIcon />}
            onClick={() => {
              capture.cancel();
              go(paths.today, 'fade');
            }}
          />
        }
        center={<RecordingPill mode={capture.mode} seconds={capture.seconds} />}
      />

      <Spacer max={40} />
      <Enter delay={0.3} className="flex justify-center">
        <Orb frame={210} orb={122} fast={recording} glyph={<MicIcon size={48} />} />
      </Enter>

      <Enter delay={0.5} className="mt-8">
        <WaveBars
          count={24}
          height={40}
          levels={capture.levels}
          playing={recording}
          className={recording ? '' : 'opacity-40'}
        />
      </Enter>

      <Enter delay={0.6} className="mt-7 px-7 text-center">
        {capture.mode === 'blocked' ? (
          <p className="text-body-relaxed text-ink-2">
            Your microphone is off. Allow it in your browser settings, or type your dream instead.
          </p>
        ) : (
          <p aria-live="polite" className="text-transcript text-ink">
            {capture.transcript}
            {capture.listening && (
              <span
                aria-hidden
                className="ml-[3px] inline-block h-[18px] w-0.5 animate-caret bg-icon align-[-3px]"
              />
            )}
            {!capture.transcript && capture.mode === 'live' && (
              <span className="text-body text-ink-3">Tell it the way you remember it…</span>
            )}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-label text-destructive">
            {error}
          </p>
        )}
      </Enter>

      <Spacer fill min={24} />
      <Enter delay={0.8} className="flex items-center gap-3 px-cta">
        <GlassIconButton
          size={56}
          label="Type instead"
          icon={<KeyboardIcon />}
          onClick={() => setTyping(true)}
        />
        <PrimaryButton
          icon={<CheckIcon size={20} strokeWidth={1.9} />}
          loading={finishing}
          disabled={!capture.canFinish}
          onClick={() => void done()}
        >
          I’m done
        </PrimaryButton>
      </Enter>

      <TypeInsteadSheet
        open={typing}
        initialText={capture.transcript}
        onClose={() => setTyping(false)}
        onSubmit={(text) => {
          capture.applyTypedText(text);
          setTyping(false);
        }}
      />
    </Screen>
  );
}
