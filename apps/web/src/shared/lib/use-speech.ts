import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type SpeechStatus = 'idle' | 'playing' | 'paused' | 'ended';

export interface SpeechControls {
  status: SpeechStatus;
  /** 0..1 through the text. */
  progress: number;
  /** False when the browser has no speech synthesis: playback is then simulated over `durationSeconds`. */
  supported: boolean;
  play(): void;
  pause(): void;
  toggle(): void;
  stop(): void;
}

interface SpeechOptions {
  /** Expected length of the read-out; drives progress between word events and the simulation. */
  durationSeconds: number;
  rate?: number;
  lang?: string;
}

interface Chunk {
  text: string;
  start: number;
}

const TICK_MS = 100;
const PREFERRED_VOICES = /samantha|google us english|aria|jenny|natural/i;

/** Sentences with their offsets. Short utterances keep Chrome from cutting speech after ~15 s. */
export function splitIntoChunks(text: string): Chunk[] {
  const chunks: Chunk[] = [];
  const pattern = /[^.!?]+[.!?]*\s*/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) chunks.push({ text: match[0], start: match.index });
  return chunks.length ? chunks : [{ text, start: 0 }];
}

function pickVoice(lang: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.replace('_', '-') === lang);
  return voices.find((v) => PREFERRED_VOICES.test(v.name)) ?? voices[0] ?? null;
}

/**
 * Read-aloud with play / pause / resume / progress (docs/03, Interpretation).
 *
 * Pause is implemented as cancel-and-remember rather than `speechSynthesis.pause()`,
 * which Chrome on Android ignores and Safari sometimes never resumes: resuming
 * restarts the current sentence. Speech stops when the text changes or the
 * component unmounts - leaving the screen or switching lens silences it.
 */
export function useSpeech(
  text: string,
  { durationSeconds, rate = 0.95, lang = 'en-US' }: SpeechOptions,
): SpeechControls {
  const supported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window;

  const chunks = useMemo(() => splitIntoChunks(text), [text]);
  const [status, setStatus] = useState<SpeechStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [spokenText, setSpokenText] = useState(text);

  /** Where playback is; mutated by speech events, never read during render. */
  const run = useRef({ index: 0, spokenChars: 0, elapsedMs: 0, lastTick: 0, generation: 0 });

  // A new text (lens swap) starts from scratch; the effect below silences the old one.
  if (spokenText !== text) {
    setSpokenText(text);
    setStatus('idle');
    setProgress(0);
  }

  const finish = useCallback(() => {
    run.current.generation += 1;
    run.current.index = 0;
    setStatus('ended');
    setProgress(1);
  }, []);

  /** Speaks the chunks from `start` on, one utterance per sentence. */
  const speakFrom = useCallback(
    (start: number) => {
      const state = run.current;
      const generation = ++state.generation;
      const voice = pickVoice(lang);

      const speak = (index: number) => {
        if (generation !== state.generation) return;
        const chunk = chunks[index];
        if (!chunk) {
          finish();
          return;
        }
        state.index = index;
        const utterance = new SpeechSynthesisUtterance(chunk.text);
        utterance.lang = lang;
        utterance.rate = rate;
        if (voice) utterance.voice = voice;
        utterance.onboundary = (event) => {
          if (generation === state.generation) state.spokenChars = chunk.start + event.charIndex;
        };
        utterance.onend = () => {
          if (generation !== state.generation) return;
          state.spokenChars = chunk.start + chunk.text.length;
          speak(index + 1);
        };
        utterance.onerror = (event) => {
          if (event.error === 'interrupted' || event.error === 'canceled') return;
          // No voice installed or speech blocked: move on to the next sentence.
          speak(index + 1);
        };
        window.speechSynthesis.speak(utterance);
      };

      speak(start);
    },
    [chunks, finish, lang, rate],
  );

  const silence = useCallback(() => {
    run.current.generation += 1;
    if (supported) window.speechSynthesis.cancel();
  }, [supported]);

  const play = useCallback(() => {
    const state = run.current;
    if (status === 'playing') return;
    if (status === 'ended' || status === 'idle') {
      state.index = 0;
      state.elapsedMs = 0;
      setProgress(0);
    }
    state.lastTick = performance.now();
    setStatus('playing');
    if (supported) {
      window.speechSynthesis.cancel();
      // Resume at the start of the sentence that was interrupted.
      state.spokenChars = chunks[state.index]?.start ?? 0;
      speakFrom(state.index);
    }
  }, [status, supported, chunks, speakFrom]);

  const pause = useCallback(() => {
    if (status !== 'playing') return;
    silence();
    setStatus('paused');
  }, [status, silence]);

  const stop = useCallback(() => {
    silence();
    run.current.index = 0;
    run.current.spokenChars = 0;
    run.current.elapsedMs = 0;
    setStatus('idle');
    setProgress(0);
  }, [silence]);

  // Silence when the text changes and on unmount - leaving the screen must not leave a voice talking.
  useEffect(() => {
    run.current.index = 0;
    run.current.spokenChars = 0;
    run.current.elapsedMs = 0;
    return silence;
  }, [text, silence]);

  // Progress: word events when the browser sends them, time otherwise - but never
  // ahead of the sentence actually being spoken.
  useEffect(() => {
    if (status !== 'playing') return;
    const timer = window.setInterval(() => {
      const state = run.current;
      const now = performance.now();
      state.elapsedMs += now - state.lastTick;
      state.lastTick = now;
      const byTime = state.elapsedMs / 1000 / Math.max(1, durationSeconds);

      if (!supported) {
        if (byTime >= 1) finish();
        else setProgress(byTime);
        return;
      }
      const total = Math.max(1, text.length);
      const chunk = chunks[state.index];
      const chunkEnd = chunk ? (chunk.start + chunk.text.length) / total : 1;
      setProgress(Math.min(1, Math.max(state.spokenChars / total, Math.min(byTime, chunkEnd))));
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [status, supported, durationSeconds, text.length, chunks, finish]);

  const toggle = useCallback(
    () => (status === 'playing' ? pause() : play()),
    [status, pause, play],
  );

  return { status, progress, supported, play, pause, toggle, stop };
}
