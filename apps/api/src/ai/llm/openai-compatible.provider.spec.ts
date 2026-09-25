import { InterpretationContentSchema } from '@dreamer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fakeOpenAi, textResponse, toolCallResponse } from '../../../test/fake-openai';
import { MockLlmProvider } from './mock.provider';
import {
  OpenAiCompatibleProvider,
  extractJson,
  type StructuredMode,
} from './openai-compatible.provider';

const content = new MockLlmProvider(0).build(
  'I was back in my grandmother’s house and the stairs kept going down.',
);
const prompt = { system: 'You interpret dreams.', user: '<dream>stairs</dream>' };

describe('OpenAiCompatibleProvider', () => {
  let server: Awaited<ReturnType<typeof fakeOpenAi>>;
  beforeEach(async () => {
    server = await fakeOpenAi();
  });
  afterEach(() => server.close());

  const provider = (structuredMode: StructuredMode, timeoutMs = 5000) =>
    new OpenAiCompatibleProvider({
      name: 'kie',
      baseURL: server.baseURL,
      apiKey: 'test-key',
      model: 'gemini-3.6-flash',
      structuredMode,
      reasoningEffort: 'low',
      timeoutMs,
    });

  it('gets the interpretation through tool calling and reads kie usage and credits', async () => {
    server.reply({
      json: toolCallResponse('interpretation', content, {
        usageMetadata: { promptTokenCount: 812, candidatesTokenCount: 640 },
        credits_consumed: 1.25,
      }),
    });
    const result = await provider('tools').structured(
      prompt,
      InterpretationContentSchema,
      'interpretation',
    );
    expect(InterpretationContentSchema.parse(result.value)).toEqual(content);
    expect(result.usage).toEqual({ inputTokens: 812, outputTokens: 640, credits: 1.25 });

    const sent = server.requests[0]!;
    expect(sent.path).toBe('/v1/chat/completions');
    expect(sent.authorization).toBe('Bearer test-key');
    expect(sent.body).toMatchObject({ model: 'gemini-3.6-flash', reasoning_effort: 'low' });
    expect((sent.body.tools as Array<{ function: { name: string } }>)[0]?.function.name).toBe(
      'interpretation',
    );
  });

  it('uses json_schema for AI Studio and reads OpenAI-style usage', async () => {
    server.reply({
      json: textResponse(JSON.stringify(content), {
        usage: { prompt_tokens: 100, completion_tokens: 50 },
      }),
    });
    const result = await provider('jsonSchema').structured(
      prompt,
      InterpretationContentSchema,
      'interpretation',
    );
    expect(result.value).toEqual(content);
    expect(result.usage).toMatchObject({ inputTokens: 100, outputTokens: 50, credits: null });
    expect((server.requests[0]!.body.response_format as { type: string }).type).toBe('json_schema');
  });

  it('falls back to JSON in the prompt, fenced or not', async () => {
    server.reply({
      json: textResponse('Here it is:\n```json\n' + JSON.stringify(content) + '\n```'),
    });
    const result = await provider('jsonPrompt').structured(
      prompt,
      InterpretationContentSchema,
      'interpretation',
    );
    expect(result.value).toEqual(content);
    expect(
      String((server.requests[0]!.body.messages as Array<{ content: string }>)[0]?.content),
    ).toContain('JSON Schema');
  });

  it('reports a prose answer as invalid output', async () => {
    server.reply({ json: textResponse('I cannot do that.') });
    await expect(
      provider('jsonPrompt').structured(prompt, InterpretationContentSchema, 'interpretation'),
    ).rejects.toMatchObject({
      failure: 'invalid_output',
    });
  });

  it('classifies 429, 5xx and timeouts', async () => {
    server.reply({ status: 429, json: { error: { message: 'slow down' } } });
    await expect(
      provider('tools').structured(prompt, InterpretationContentSchema, 'x'),
    ).rejects.toMatchObject({ failure: 'rate_limited' });
    server.reply({ status: 503, json: { error: { message: 'down' } } });
    await expect(
      provider('tools').structured(prompt, InterpretationContentSchema, 'x'),
    ).rejects.toMatchObject({ failure: 'server_error' });
    server.reply({ delayMs: 400, json: toolCallResponse('x', content) });
    await expect(
      provider('tools', 100).structured(prompt, InterpretationContentSchema, 'x'),
    ).rejects.toMatchObject({ failure: 'timeout' });
  });

  it('streams text deltas and keeps the final usage', async () => {
    const chunk = (delta: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
      id: 'c',
      object: 'chat.completion.chunk',
      created: 1,
      model: 'gemini',
      choices: [{ index: 0, delta, finish_reason: null }],
      ...extra,
    });
    server.reply({
      sse: [
        chunk({ role: 'assistant', content: 'Endless ' }),
        chunk({ content: 'stairs ' }),
        chunk({ content: 'appear.' }),
        {
          id: 'c',
          object: 'chat.completion.chunk',
          created: 1,
          model: 'gemini',
          choices: [],
          usage: { prompt_tokens: 10, completion_tokens: 3, total_tokens: 13 },
        },
      ],
    });
    const deltas: string[] = [];
    const result = await provider('tools').stream(prompt, (d) => deltas.push(d));
    expect(deltas.join('')).toBe('Endless stairs appear.');
    expect(result.value).toBe('Endless stairs appear.');
    expect(result.usage).toMatchObject({ inputTokens: 10, outputTokens: 3 });
    expect(server.requests[0]!.body.stream).toBe(true);
  });
});

describe('extractJson', () => {
  it('finds the object in a fence or in prose', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('Sure! {"a":2} Hope it helps')).toEqual({ a: 2 });
    expect(() => extractJson('nothing here')).toThrow();
  });
});
