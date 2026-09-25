import { useCallback, useEffect, useRef, useState } from 'react';

export type RecorderStatus =
  | 'idle'
  | 'requesting'
  | 'recording'
  | 'stopped'
  /** The user (or the browser policy) refused the microphone. */
  | 'denied'
  /** No MediaRecorder / getUserMedia (old browser, insecure origin). */
  | 'unsupported';

export interface Recording {
  blob: Blob;
  mimeType: string;
  seconds: number;
}

export interface RecorderControls {
  status: RecorderStatus;
  /** Whole seconds recorded so far. */
  seconds: number;
  /** One level per waveform bar, 0..1; empty until audio flows. */
  levels: number[];
  start(): Promise<void>;
  /** Stops and hands back the audio (null if nothing was recorded). */
  stop(): Promise<Recording | null>;
  /** Stops and throws the audio away. */
  cancel(): void;
}

interface RecorderOptions {
  bars?: number;
  /** Recording stops by itself after this long. */
  maxSeconds?: number;
}

/** Safari records audio/mp4, everyone else webm/opus. */
const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
];
const LEVEL_INTERVAL_MS = 80;

function pickMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
}

export function isRecordingSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia
  );
}

/**
 * Microphone recording for the Record screen: MediaRecorder for the audio,
 * an AnalyserNode for the live waveform, a timer, and honest states for a
 * refused or missing microphone (the screen then offers typing instead).
 */
export function useRecorder({
  bars = 24,
  maxSeconds = 300,
}: RecorderOptions = {}): RecorderControls {
  const [status, setStatus] = useState<RecorderStatus>(() =>
    isRecordingSupported() ? 'idle' : 'unsupported',
  );
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);

  const media = useRef<{
    stream?: MediaStream;
    recorder?: MediaRecorder;
    context?: AudioContext;
    chunks: Blob[];
    startedAt: number;
    timers: number[];
  }>({ chunks: [], startedAt: 0, timers: [] });
  /** Bumped by every start and cancel: a permission that resolves late belongs to a stale session. */
  const session = useRef(0);

  const release = useCallback(() => {
    const m = media.current;
    m.timers.forEach((t) => window.clearInterval(t));
    m.timers = [];
    m.stream?.getTracks().forEach((track) => track.stop());
    void m.context?.close().catch(() => undefined);
    m.stream = undefined;
    m.context = undefined;
    setLevels([]);
  }, []);

  const stop = useCallback((): Promise<Recording | null> => {
    const m = media.current;
    const recorder = m.recorder;
    if (!recorder || recorder.state === 'inactive') {
      release();
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || pickMimeType() || 'audio/webm';
        const blob = new Blob(m.chunks, { type: mimeType });
        const recordedSeconds = Math.round((performance.now() - m.startedAt) / 1000);
        m.recorder = undefined;
        release();
        setStatus('stopped');
        resolve(blob.size > 0 ? { blob, mimeType, seconds: recordedSeconds } : null);
      };
      recorder.stop();
    });
  }, [release]);

  const cancel = useCallback(() => {
    session.current += 1;
    const recorder = media.current.recorder;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      recorder.stop();
    }
    media.current.recorder = undefined;
    release();
    setStatus((s) => (s === 'unsupported' || s === 'denied' ? s : 'idle'));
  }, [release]);

  const start = useCallback(async () => {
    if (!isRecordingSupported()) {
      setStatus('unsupported');
      return;
    }
    const current = ++session.current;
    setStatus('requesting');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch {
      if (current === session.current) setStatus('denied');
      return;
    }
    if (current !== session.current) {
      // Cancelled while the permission prompt was open: give the microphone straight back.
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    const m = media.current;
    const mimeType = pickMimeType();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    m.stream = stream;
    m.recorder = recorder;
    m.chunks = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) m.chunks.push(event.data);
    };
    recorder.start(1000);
    m.startedAt = performance.now();
    setSeconds(0);
    setStatus('recording');

    // Waveform: frequency bins folded into `bars` levels.
    try {
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.7;
      context.createMediaStreamSource(stream).connect(analyser);
      m.context = context;
      const bins = new Uint8Array(analyser.frequencyBinCount);
      m.timers.push(
        window.setInterval(() => {
          analyser.getByteFrequencyData(bins);
          const perBar = Math.max(1, Math.floor(bins.length / bars));
          setLevels(
            Array.from({ length: bars }, (_, i) => {
              let sum = 0;
              for (let j = 0; j < perBar; j++) sum += bins[i * perBar + j] ?? 0;
              return Math.min(1, sum / perBar / 180);
            }),
          );
        }, LEVEL_INTERVAL_MS),
      );
    } catch {
      // No Web Audio: the bars fall back to their CSS loop.
    }

    m.timers.push(
      window.setInterval(() => {
        const elapsed = Math.floor((performance.now() - m.startedAt) / 1000);
        setSeconds(elapsed);
        if (elapsed >= maxSeconds) void stop();
      }, 250),
    );
  }, [bars, maxSeconds, stop]);

  useEffect(() => cancel, [cancel]);

  return { status, seconds, levels, start, stop, cancel };
}
