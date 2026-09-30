import { InterpretationContentSchema } from '@dreamer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { fakeOpenAi } from '../../../test/fake-openai';
import { GeminiNativeProvider, geminiSchemaOf } from './gemini-native.provider';
import { MockLlmProvider } from './mock.provider';

const content = new MockLlmProvider(0).build('I was back in my grandmother’s house.');
const prompt = { system: 'You interpret dreams.', user: '<dream>stairs</dream>' };
/** What kie.ai answers (shapes recorded from the real endpoint, 2026-09-25). */
const answer = (text: string) => ({
  candidates: [{ finishReason: 'STOP', index: 0, content: { role: 'model', parts: [{ text }] } }],
  usageMetadata: { promptTokenCount: 812, candidatesTokenCount: 640, thinkingTokenCount: 230 },
  credits_consumed: 1.25,
});

describe('GeminiNativeProvider (kie.ai /gemini/v1)', () => {
  let server: Awaited<ReturnType<typeof fakeOpenAi>>;
  beforeEach(async () => {
    server = await fakeOpenAi();
  });
  afterEach(() => server.close());

  const provider = (timeoutMs = 5000, streamFlag: 'body' | 'query' = 'body') =>
    new GeminiNativeProvider({
      name: 'kie',
      baseURL: server.baseURL,
      apiKey: 'test-key',
      model: 'gemini-3-6-flash',
      streamFlag,
      thinkingLevel: 'low',
      timeoutMs,
    });

  it('asks for JSON in the Gemini schema and reads tokens and credits', async () => {
    server.reply({ json: answer(JSON.stringify(content)) });
    const result = await provider().structured(prompt, InterpretationContentSchema);
    expect(InterpretationContentSchema.parse(result.value)).toEqual(content);
    expect(result.usage).toEqual({ inputTokens: 812, outputTokens: 640, credits: 1.25 });

    const sent = server.requests[0]!;
    expect(sent.path).toBe('/v1/models/gemini-3-6-flash:generateContent');
    expect(sent.authorization).toBe('Bearer test-key');
    expect(sent.body).toMatchObject({
      systemInstruction: { parts: [{ text: 'You interpret dreams.' }] },
      contents: [{ role: 'user', parts: [{ text: '<dream>stairs</dream>' }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: { type: 'OBJECT' },
        thinkingConfig: { thinkingLevel: 'low' },
      },
    });
  });

  it('streams text deltas from SSE and keeps the usage of the last event', async () => {
    server.reply({
      sse: [
        { candidates: [{ content: { role: 'model', parts: [{ text: 'Stairs going ' }] } }] },
        { candidates: [{ content: { role: 'model', parts: [{ text: 'down.' }] } }] },
        {
          usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 10 },
          credits_consumed: 0.01,
        },
      ],
    });
    const deltas: string[] = [];
    const result = await provider().stream(prompt, (d) => deltas.push(d));
    expect(deltas).toEqual(['Stairs going ', 'down.']);
    expect(result.value).toBe('Stairs going down.');
    expect(result.usage).toEqual({ inputTokens: 12, outputTokens: 10, credits: 0.01 });
    expect(server.requests[0]!.path).toBe('/v1/models/gemini-3-6-flash:streamGenerateContent');
    expect(server.requests[0]!.body.stream).toBe(true);
  });

  it('streams with ?alt=sse where the host wants it (Google)', async () => {
    server.reply({ sse: [{ candidates: [{ content: { parts: [{ text: 'Hi' }] } }] }] });
    await provider(5000, 'query').stream(prompt, () => undefined);
    expect(server.requests[0]!.path).toBe(
      '/v1/models/gemini-3-6-flash:streamGenerateContent?alt=sse',
    );
    expect(server.requests[0]!.body.stream).toBeUndefined();
  });

  it('classifies failures for the fallback', async () => {
    server.reply({ status: 429, json: { error: 'slow down' } });
    await expect(provider().structured(prompt, InterpretationContentSchema)).rejects.toMatchObject({
      failure: 'rate_limited',
    });
    server.reply({ status: 503, json: {} });
    await expect(provider().stream(prompt, () => undefined)).rejects.toMatchObject({
      failure: 'server_error',
    });
    // kie.ai's own envelope on a 200 - to a stream too (recorded: no credits left).
    server.reply({ json: { code: 402, msg: 'Credits insufficient', data: null } });
    await expect(provider().stream(prompt, () => undefined)).rejects.toMatchObject({
      failure: 'bad_request',
      message: expect.stringContaining('402 Credits insufficient'),
    });
    server.reply({ json: { code: 401, msg: 'You do not have access permissions' } });
    await expect(provider().structured(prompt, InterpretationContentSchema)).rejects.toMatchObject({
      failure: 'bad_request',
    });
    server.reply({ json: answer('Sure! Here is your dream...') });
    await expect(provider().structured(prompt, InterpretationContentSchema)).rejects.toMatchObject({
      failure: 'invalid_output',
    });
    server.reply({ json: answer('{}'), delayMs: 300 });
    await expect(
      provider(100).structured(prompt, InterpretationContentSchema),
    ).rejects.toMatchObject({ failure: 'timeout' });
  });

  it('turns a zod schema into Gemini’s: upper-case types, nullable, no unknown keywords', () => {
    const schema = geminiSchemaOf(
      z.object({
        title: z.string().min(1).max(80),
        lens: z.enum(['psychology', 'spiritual']),
        note: z.string().nullable(),
        tags: z.array(z.string()).min(1).max(3),
        kind: z.literal('dream'),
      }),
    );
    expect(schema).toEqual({
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING', minLength: 1, maxLength: 80 },
        lens: { type: 'STRING', enum: ['psychology', 'spiritual'] },
        note: { type: 'STRING', nullable: true },
        tags: { type: 'ARRAY', items: { type: 'STRING' }, minItems: 1, maxItems: 3 },
        kind: { type: 'STRING', enum: ['dream'] },
      },
      required: ['title', 'lens', 'note', 'tags', 'kind'],
    });
    expect(JSON.stringify(schema)).not.toMatch(/additionalProperties|\$schema|const/);
  });
});
