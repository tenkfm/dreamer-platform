import { useCallback, useEffect, useRef, useState } from 'react';

/* The Web Speech recognition API is not in lib.dom yet; this is the slice we use. */
interface RecognitionAlternative {
  transcript: string;
}
interface RecognitionResult {
  readonly isFinal: boolean;
  readonly [index: number]: RecognitionAlternative;
}
interface RecognitionEvent {
  readonly resultIndex: number;
  readonly results: { readonly length: number; readonly [index: number]: RecognitionResult };
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface LiveTranscript {
  supported: boolean;
  listening: boolean;
  /** Final words plus the words still being recognised. */
  transcript: string;
  start(): void;
  stop(): void;
}

/**
 * Live preview of what is being said, where the browser can recognise speech
 * (Chrome, Safari). It is only a preview: the transcript that counts comes from
 * the uploaded recording. Chrome ends recognition after a pause, so it is
 * restarted for as long as we are listening.
 */
export function useLiveTranscript(lang = 'en-US'): LiveTranscript {
  const Ctor = recognitionCtor();
  const [listening, setListening] = useState(false);
  const [finalText, setFinalText] = useState('');
  const [interim, setInterim] = useState('');
  const recognition = useRef<Recognition | null>(null);
  const wanted = useRef(false);

  const stop = useCallback(() => {
    wanted.current = false;
    recognition.current?.stop();
    setListening(false);
  }, []);

  const start = useCallback(() => {
    if (!Ctor || wanted.current) return;
    wanted.current = true;
    const r = new Ctor();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (event) => {
      let finals = '';
      let pending = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result?.[0]?.transcript ?? '';
        if (result?.isFinal) finals += text;
        else pending += text;
      }
      if (finals) setFinalText((prev) => `${prev} ${finals}`.replace(/\s+/g, ' ').trim());
      setInterim(pending.trim());
    };
    r.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') stop();
    };
    r.onend = () => {
      if (wanted.current) {
        try {
          r.start();
        } catch {
          stop();
        }
      }
    };
    recognition.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      wanted.current = false;
    }
  }, [Ctor, lang, stop]);

  useEffect(
    () => () => {
      wanted.current = false;
      recognition.current?.abort();
    },
    [],
  );

  const transcript = [finalText, interim].filter(Boolean).join(' ');
  return { supported: !!Ctor, listening, transcript, start, stop };
}
