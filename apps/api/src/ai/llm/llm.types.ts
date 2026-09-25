import type { ZodType } from 'zod';

/** A prompt as the providers take it: system instructions + the user turn. */
export interface LlmPrompt {
  system: string;
  user: string;
}

/** What a provider reports it spent. */
export interface LlmUsage {
  inputTokens: number | null;
  outputTokens: number | null;
  /** kie.ai `credits_consumed`, when the provider bills in credits. */
  credits: number | null;
}

export interface LlmResult<T> {
  value: T;
  usage: LlmUsage;
  latencyMs: number;
}

/** Why a call failed - decides whether a retry or the fallback may help. */
export type LlmFailure =
  | 'timeout'
  | 'rate_limited'
  | 'server_error'
  | 'invalid_output'
  | 'bad_request'
  | 'network'
  | 'unknown';

export class LlmError extends Error {
  constructor(
    readonly failure: LlmFailure,
    message: string,
    readonly usage: LlmUsage = { inputTokens: null, outputTokens: null, credits: null },
    readonly latencyMs = 0,
  ) {
    super(message);
    this.name = 'LlmError';
  }
}

/** One LLM behind an OpenAI-compatible endpoint (kie.ai, Google AI Studio) or the mock. */
export interface LlmProvider {
  /** "kie" | "google" | "mock" - written to AiUsage and to the interpretation. */
  readonly name: string;
  readonly model: string;
  /** A JSON object matching `schema` (validated by the caller as well). */
  structured<T>(
    prompt: LlmPrompt,
    schema: ZodType<T>,
    toolName: string,
  ): Promise<LlmResult<unknown>>;
  /** Plain text, streamed chunk by chunk; the final usage arrives with the last chunk. */
  stream(prompt: LlmPrompt, onDelta: (delta: string) => void): Promise<LlmResult<string>>;
}
