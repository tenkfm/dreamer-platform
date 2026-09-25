import { useCallback, useEffect, useState } from 'react';
import { LIMITS } from '@dreamer/shared/web';
import { DEMO_TRANSCRIPT, useGateways } from '@/data';
import { dreamDraftStore } from '@/entities/dream';
import { env } from '@/shared/config/env';
import { track } from '@/shared/lib/analytics';
import { useLiveTranscript } from '@/shared/lib/use-live-transcript';
import { useRecorder } from '@/shared/lib/use-recorder';
import { useTypewriter } from '@/shared/lib/use-typewriter';

/**
 * - `live`: the microphone is recording.
 * - `demo`: no microphone on mocks - the design's transcript types itself in.
 * - `blocked`: no microphone and a real backend - the user types instead.
 * - `typed`: the user switched to the keyboard.
 */
export type CaptureMode = 'starting' | 'live' | 'demo' | 'blocked' | 'typed';

/**
 * Everything the Record screen does: records audio with a live waveform and
 * timer, previews the words where the browser can recognise speech, and hands
 * a draft (transcript + uploaded recording) to the Details step.
 */
export function useDreamCapture() {
  const { recordings } = useGateways();
  const recorder = useRecorder({ maxSeconds: LIMITS.recordingMaxSeconds });
  const live = useLiveTranscript();
  const [typed, setTyped] = useState<string | null>(null);
  const [demoSeconds, setDemoSeconds] = useState(0);

  const micUnavailable = recorder.status === 'denied' || recorder.status === 'unsupported';
  const mode: CaptureMode =
    typed !== null
      ? 'typed'
      : recorder.status === 'recording'
        ? 'live'
        : micUnavailable
          ? env.dataSource === 'mock'
            ? 'demo'
            : 'blocked'
          : 'starting';

  // Demo text on mocks when nothing is being recognised (~2 chars / 80 ms, docs/03).
  const demo = useTypewriter(DEMO_TRANSCRIPT, {
    step: 2,
    intervalMs: 80,
    delayMs: 600,
    enabled: env.dataSource === 'mock' && !live.transcript && (mode === 'demo' || mode === 'live'),
  });
  const demoText = env.dataSource === 'mock' && !live.transcript ? demo.typed : '';
  const transcript = typed ?? (live.transcript || demoText);

  const { start: startRecorder, cancel: cancelRecorder } = recorder;
  useEffect(() => {
    track('record_started');
    void startRecorder();
    return cancelRecorder;
  }, [startRecorder, cancelRecorder]);

  // Live words start once the microphone is ours (avoids a second permission prompt).
  useEffect(() => {
    if (recorder.status === 'recording' && live.supported && !live.listening) live.start();
  }, [recorder.status, live]);

  // The pill keeps counting in demo mode.
  useEffect(() => {
    if (mode !== 'demo') return;
    const timer = window.setInterval(() => setDemoSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [mode]);

  const seconds = mode === 'demo' ? demoSeconds : recorder.seconds;

  const applyTypedText = useCallback(
    (text: string) => {
      recorder.cancel();
      live.stop();
      setTyped(text.trim());
    },
    [recorder, live],
  );

  /** Stops, uploads the audio and stores the draft. Resolves when Details can open. */
  const finish = useCallback(async () => {
    live.stop();
    const recording = await recorder.stop();
    let recordingId: string | null = null;
    let serverTranscript = '';
    if (recording && typed === null) {
      const upload = await recordings.upload(recording.blob, recording.mimeType);
      recordingId = upload.recordingId;
      serverTranscript = upload.transcript;
    }
    const text =
      typed ??
      (serverTranscript || live.transcript || (env.dataSource === 'mock' ? DEMO_TRANSCRIPT : ''));
    const total = recording?.seconds ?? seconds;
    track('record_finished', { seconds: total });
    dreamDraftStore.set({ transcript: text, recordingId, seconds: total });
  }, [live, recorder, recordings, typed, seconds]);

  const cancel = useCallback(() => {
    recorder.cancel();
    live.stop();
    dreamDraftStore.reset();
  }, [recorder, live]);

  return {
    mode,
    seconds,
    levels: recorder.levels,
    transcript,
    /** Still typing the transcript in (caret blinks). */
    listening: mode === 'live' || mode === 'demo',
    canFinish: !!transcript.trim() || mode === 'live',
    applyTypedText,
    finish,
    cancel,
  };
}
