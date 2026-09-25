import {
  AIMessage,
  AIMessageChunk,
  HumanMessage,
  SystemMessage,
  type BaseMessage,
} from '@langchain/core/messages';
import { ChatOpenAI } from '@langchain/openai';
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

export type StructuredMode = 'tools' | 'jsonSchema' | 'jsonPrompt';

export interface OpenAiCompatibleOptions {
  /** "kie" | "google" */
  name: string;
  baseURL: string;
  apiKey: string;
  model: string;
  structuredMode: StructuredMode;
  reasoningEffort: 'none' | 'minimal' | 'low' | 'medium' | 'high';
  timeoutMs: number;
}

/** The JSON Schema handed to the model. zod stays the judge of what comes back. */
function jsonSchemaOf(schema: ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as Record<
    string,
    unknown
  >;
  delete json.$schema;
  return json;
}

/** `{...}` out of a reply that may wrap it in prose or a ``` fence. */
export function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const candidate = fenced?.[1] ?? text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  return JSON.parse(candidate);
}

function classify(error: unknown): LlmFailure {
  const e = error as {
    status?: number;
    name?: string;
    message?: string;
    code?: string;
    cause?: { code?: string };
  };
  // The OpenAI SDK's error classes set `name` to "Error"; the constructor says what happened.
  const kind = `${e.name ?? ''} ${(error as object | null)?.constructor?.name ?? ''}`;
  if (/Timeout/.test(kind) || /timed? ?out/i.test(e.message ?? '')) return 'timeout';
  if (e.status === 429) return 'rate_limited';
  if (typeof e.status === 'number' && e.status >= 500) return 'server_error';
  if (typeof e.status === 'number' && e.status >= 400) return 'bad_request';
  if (
    /APIConnectionError/.test(kind) ||
    e.code === 'ECONNREFUSED' ||
    e.cause?.code === 'ECONNREFUSED' ||
    /connection error|fetch failed|ECONN/i.test(e.message ?? '')
  ) {
    return 'network';
  }
  return 'unknown';
}

const textOf = (message: BaseMessage): string =>
  typeof message.content === 'string'
    ? message.content
    : message.content
        .map((part) => (typeof part === 'string' ? part : 'text' in part ? String(part.text) : ''))
        .join('');

/**
 * A Gemini model behind an OpenAI-compatible endpoint, through LangChain's
 * ChatOpenAI with a different baseURL per provider (docs/01): kie.ai
 * (`https://api.kie.ai/<model>-openai/v1`) and Google AI Studio
 * (`.../v1beta/openai/`). No retries inside - the LlmService decides what a
 * failure means (retry, fallback, give up).
 */
export class OpenAiCompatibleProvider implements LlmProvider {
  readonly name: string;
  readonly model: string;

  constructor(private readonly options: OpenAiCompatibleOptions) {
    this.name = options.name;
    this.model = options.model;
  }

  private chat(streaming = false): ChatOpenAI {
    const { reasoningEffort } = this.options;
    return new ChatOpenAI({
      model: this.options.model,
      apiKey: this.options.apiKey,
      configuration: { baseURL: this.options.baseURL },
      timeout: this.options.timeoutMs,
      maxRetries: 0,
      streaming,
      streamUsage: true,
      // Keeps the provider's own usage fields (usageMetadata, credits_consumed).
      __includeRawResponse: true,
      ...(reasoningEffort !== 'none' ? { modelKwargs: { reasoning_effort: reasoningEffort } } : {}),
    });
  }

  private messages(prompt: LlmPrompt, extraSystem = ''): BaseMessage[] {
    return [new SystemMessage(prompt.system + extraSystem), new HumanMessage(prompt.user)];
  }

  private usage(message: BaseMessage): LlmUsage {
    const raw = (message.additional_kwargs as Record<string, unknown> | undefined)?.__raw_response;
    const meta = (message as AIMessage).usage_metadata;
    return usageFromRaw(
      raw,
      meta ? { input_tokens: meta.input_tokens, output_tokens: meta.output_tokens } : undefined,
    );
  }

  async structured<T>(
    prompt: LlmPrompt,
    schema: ZodType<T>,
    toolName: string,
  ): Promise<LlmResult<unknown>> {
    const started = Date.now();
    const jsonSchema = jsonSchemaOf(schema);
    try {
      if (this.options.structuredMode === 'jsonPrompt') {
        const reply = await this.chat().invoke(
          this.messages(
            prompt,
            `\n\nReply with a single JSON object and nothing else. It must match this JSON Schema:\n${JSON.stringify(jsonSchema)}`,
          ),
        );
        const usage = this.usage(reply);
        try {
          return { value: extractJson(textOf(reply)), usage, latencyMs: Date.now() - started };
        } catch {
          throw new LlmError(
            'invalid_output',
            'The model did not return JSON',
            usage,
            Date.now() - started,
          );
        }
      }

      const runnable = this.chat().withStructuredOutput(
        { ...jsonSchema, title: toolName, description: `Submit the ${toolName}` },
        {
          name: toolName,
          method: this.options.structuredMode === 'tools' ? 'functionCalling' : 'jsonSchema',
          includeRaw: true,
          strict: false,
        },
      );
      const { raw, parsed } = (await runnable.invoke(this.messages(prompt))) as {
        raw: BaseMessage;
        parsed: unknown;
      };
      const usage = this.usage(raw);
      if (parsed === null || parsed === undefined) {
        throw new LlmError(
          'invalid_output',
          'The model returned no structured output',
          usage,
          Date.now() - started,
        );
      }
      return { value: parsed, usage, latencyMs: Date.now() - started };
    } catch (error) {
      if (error instanceof LlmError) throw error;
      const failure = classify(error);
      // An output parser error means the model answered, but not in the shape asked for.
      const parsing =
        /parse|OutputParser|JSON/i.test((error as Error).message ?? '') && failure === 'unknown';
      throw new LlmError(
        parsing ? 'invalid_output' : failure,
        (error as Error).message?.slice(0, 300) ?? 'LLM call failed',
        undefined,
        Date.now() - started,
      );
    }
  }

  async stream(prompt: LlmPrompt, onDelta: (delta: string) => void): Promise<LlmResult<string>> {
    const started = Date.now();
    let text = '';
    let last: AIMessageChunk | undefined;
    try {
      for await (const chunk of await this.chat(true).stream(this.messages(prompt))) {
        const delta = textOf(chunk);
        if (delta) {
          text += delta;
          onDelta(delta);
        }
        last = last ? last.concat(chunk) : chunk;
      }
    } catch (error) {
      throw new LlmError(
        classify(error),
        (error as Error).message?.slice(0, 300) ?? 'LLM stream failed',
        undefined,
        Date.now() - started,
      );
    }
    if (!text.trim())
      throw new LlmError(
        'invalid_output',
        'The model streamed no text',
        last ? this.usage(last) : undefined,
        Date.now() - started,
      );
    return {
      value: text,
      usage: last ? this.usage(last) : { inputTokens: null, outputTokens: null, credits: null },
      latencyMs: Date.now() - started,
    };
  }
}
