import { z, type ZodType } from 'zod';
import {
  LlmError,
  type LlmFailure,
  type LlmPrompt,
  type LlmProvider,
  type LlmResult,
  type LlmUsage,
} from './llm.types';
import { usageFromRaw } from './usage';

export interface GeminiNativeOptions {
  /** "kie" | "google" */
  name: string;
  /** Up to the version: `https://api.kie.ai/gemini/v1`. */
  baseURL: string;
  apiKey: string;
  model: string;
  /** kie.ai streams on `"stream": true` in the body; Google on `?alt=sse`. */
  streamFlag: 'body' | 'query';
  thinkingLevel: 'none' | 'minimal' | 'low' | 'medium' | 'high';
  timeoutMs: number;
}

type Json = Record<string, unknown>;

/**
 * Gemini's own response schema is an OpenAPI subset: upper-case types,
 * `nullable` instead of a null branch, and no keywords it does not know -
 * kie.ai ignores `responseJsonSchema`, so this is what shapes the answer.
 * zod still judges the result.
 */
export function geminiSchemaOf(schema: ZodType): Json {
  const json = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as Json;
  const convert = (node: Json): Json => {
    const out: Json = {};
    const anyOf = (node.anyOf ?? node.oneOf) as Json[] | undefined;
    if (anyOf) {
      const rest = anyOf.filter((n) => n.type !== 'null');
      const converted = rest.length === 1 ? convert(rest[0]!) : { anyOf: rest.map(convert) };
      return rest.length < anyOf.length ? { ...converted, nullable: true } : converted;
    }
    const type = Array.isArray(node.type)
      ? (node.type as string[]).find((t) => t !== 'null')
      : (node.type as string | undefined);
    if (Array.isArray(node.type) && (node.type as string[]).includes('null')) out.nullable = true;
    if (type) out.type = type.toUpperCase();
    if (node.const !== undefined) out.enum = [node.const];
    for (const key of [
      'description',
      'enum',
      'format',
      'minItems',
      'maxItems',
      'minimum',
      'maximum',
      'minLength',
      'maxLength',
      'required',
    ])
      if (node[key] !== undefined && out[key] === undefined) out[key] = node[key];
    if (node.properties)
      out.properties = Object.fromEntries(
        Object.entries(node.properties as Record<string, Json>).map(([k, v]) => [k, convert(v)]),
      );
    if (node.items && typeof node.items === 'object') out.items = convert(node.items as Json);
    return out;
  };
  return convert(json);
}

const statusFailure = (status: number): LlmFailure =>
  status === 429
    ? 'rate_limited'
    : status >= 500
      ? 'server_error'
      : status >= 400
        ? 'bad_request'
        : 'unknown';

const textOf = (chunk: Json): string =>
  (
    ((chunk.candidates as Json[] | undefined)?.[0]?.content as Json | undefined)?.parts as
      Json[] | undefined
  )
    ?.filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text as string)
    .join('') ?? '';

/**
 * A Gemini model through Gemini's own REST API - what kie.ai serves at
 * `/gemini/v1/models/<model>:generateContent` (Bearer key; usage in
 * `usageMetadata`, cost in `credits_consumed`). No retries inside: the
 * LlmService decides what a failure means.
 */
export class GeminiNativeProvider implements LlmProvider {
  readonly name: string;
  readonly model: string;

  constructor(private readonly options: GeminiNativeOptions) {
    this.name = options.name;
    this.model = options.model;
  }

  private url(method: 'generateContent' | 'streamGenerateContent'): string {
    const base = this.options.baseURL.replace(/\/$/, '');
    const query = method === 'streamGenerateContent' && this.options.streamFlag === 'query';
    return `${base}/models/${this.options.model}:${method}${query ? '?alt=sse' : ''}`;
  }

  private body(prompt: LlmPrompt, generation: Json = {}): Json {
    const { thinkingLevel } = this.options;
    return {
      systemInstruction: { parts: [{ text: prompt.system }] },
      contents: [{ role: 'user', parts: [{ text: prompt.user }] }],
      generationConfig: {
        ...generation,
        ...(thinkingLevel !== 'none' ? { thinkingConfig: { thinkingLevel } } : {}),
      },
    };
  }

  /** POST with the timeout; failures become LlmErrors with their class. */
  private async post(url: string, body: Json, started: number): Promise<Response> {
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.options.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
    } catch (error) {
      const name = (error as Error).name;
      throw new LlmError(
        name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'network',
        `${this.name}: ${(error as Error).message}`.slice(0, 300),
        undefined,
        Date.now() - started,
      );
    }
    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 200);
      throw new LlmError(
        statusFailure(response.status),
        `${this.name}: HTTP ${response.status} ${detail}`,
        undefined,
        Date.now() - started,
      );
    }
    return response;
  }

  /** kie.ai can answer 200 with its own error envelope `{ code, msg }`. */
  private envelopeError(json: Json, started: number, usage?: LlmUsage): LlmError | null {
    if (json.candidates || typeof json.code !== 'number' || json.code === 200) return null;
    return new LlmError(
      statusFailure(json.code),
      `${this.name}: ${json.code} ${String(json.msg ?? '').slice(0, 200)}`,
      usage,
      Date.now() - started,
    );
  }

  async structured<T>(prompt: LlmPrompt, schema: ZodType<T>): Promise<LlmResult<unknown>> {
    const started = Date.now();
    const response = await this.post(
      this.url('generateContent'),
      this.body(prompt, {
        responseMimeType: 'application/json',
        responseSchema: geminiSchemaOf(schema),
      }),
      started,
    );
    const json = (await response.json()) as Json;
    const usage = usageFromRaw(json);
    const envelope = this.envelopeError(json, started, usage);
    if (envelope) throw envelope;
    const text = textOf(json);
    try {
      return { value: JSON.parse(text), usage, latencyMs: Date.now() - started };
    } catch {
      throw new LlmError(
        'invalid_output',
        `${this.name}: the model did not return JSON`,
        usage,
        Date.now() - started,
      );
    }
  }

  async stream(prompt: LlmPrompt, onDelta: (delta: string) => void): Promise<LlmResult<string>> {
    const started = Date.now();
    const body = this.body(prompt);
    const response = await this.post(
      this.url('streamGenerateContent'),
      this.options.streamFlag === 'body' ? { ...body, stream: true } : body,
      started,
    );
    // kie.ai answers a refused stream (e.g. 402 credits) with 200 and a JSON envelope, not SSE.
    if (response.headers.get('content-type')?.includes('application/json')) {
      const json = (await response.json()) as Json;
      throw (
        this.envelopeError(json, started) ??
        new LlmError(
          'invalid_output',
          `${this.name}: a JSON answer to a stream`,
          undefined,
          Date.now() - started,
        )
      );
    }
    let text = '';
    let usage: LlmUsage = { inputTokens: null, outputTokens: null, credits: null };
    let buffer = '';
    const handle = (line: string) => {
      if (!line.startsWith('data:')) return;
      const data = line.slice(5).trim();
      if (!data || data === '[DONE]') return;
      const chunk = JSON.parse(data) as Json;
      const envelope = this.envelopeError(chunk, started);
      if (envelope) throw envelope;
      if (chunk.usageMetadata || chunk.credits_consumed !== undefined) {
        const next = usageFromRaw(chunk);
        usage = {
          inputTokens: next.inputTokens ?? usage.inputTokens,
          outputTokens: next.outputTokens ?? usage.outputTokens,
          credits: next.credits ?? usage.credits,
        };
      }
      const delta = textOf(chunk);
      if (delta) {
        text += delta;
        onDelta(delta);
      }
    };
    try {
      const decoder = new TextDecoder();
      for await (const bytes of response.body as unknown as AsyncIterable<Uint8Array>) {
        buffer += decoder.decode(bytes, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        lines.forEach(handle);
      }
      handle(buffer);
    } catch (error) {
      if (error instanceof LlmError) throw error;
      const name = (error as Error).name;
      throw new LlmError(
        name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'network',
        `${this.name}: stream broke: ${(error as Error).message}`.slice(0, 300),
        usage,
        Date.now() - started,
      );
    }
    if (!text.trim())
      throw new LlmError(
        'invalid_output',
        `${this.name}: the model streamed no text`,
        usage,
        Date.now() - started,
      );
    return { value: text, usage, latencyMs: Date.now() - started };
  }
}
