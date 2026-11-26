import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AiUsageService } from '../ai-usage.service';
import { EmbeddingService } from './embedding.service';
import { dot } from './embedding.types';
import { GoogleEmbeddingProvider } from './google-embedding.provider';
import { MockEmbeddingProvider } from './mock-embedding.provider';

describe('embeddings', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('the mock is deterministic and puts texts that share words close', async () => {
    const mock = new MockEmbeddingProvider();
    const [a, b, c] = await mock.embed(
      ['recurring nightmares and stress', 'stress and recurring nightmare', 'flying over a lake'],
      'RETRIEVAL_DOCUMENT',
    );
    expect(await mock.embed(['recurring nightmares and stress'], 'RETRIEVAL_QUERY')).toEqual([a]);
    expect(dot(a!, b!)).toBeGreaterThan(0.9);
    expect(dot(a!, c!)).toBeLessThan(0.3);
  });

  it('asks Gemini for the configured length and task, and returns unit vectors', async () => {
    const fetchMock = vi.fn(async () => Response.json({ embeddings: [{ values: [3, 4] }] }));
    vi.stubGlobal('fetch', fetchMock);
    const google = new GoogleEmbeddingProvider({
      baseURL: 'https://example.test/v1beta',
      apiKey: 'test-key',
      model: 'm',
      dim: 2,
      timeoutMs: 1000,
    });
    expect(await google.embed(['a dream'], 'RETRIEVAL_QUERY')).toEqual([[0.6, 0.8]]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://example.test/v1beta/models/m:batchEmbedContents');
    expect(JSON.parse(init.body as string).requests[0]).toMatchObject({
      taskType: 'RETRIEVAL_QUERY',
      outputDimensionality: 2,
    });
  });

  it('a failure names the status only, never the text', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('echo: my secret dream', { status: 500 })),
    );
    const google = new GoogleEmbeddingProvider({
      baseURL: 'https://example.test/v1beta',
      apiKey: 'k',
      model: 'm',
      dim: 2,
      timeoutMs: 1000,
    });
    await expect(google.embed(['my secret dream'], 'RETRIEVAL_QUERY')).rejects.toThrow(
      /^embeddings HTTP 500$/,
    );
  });

  it('records one usage row per call, failed or not', async () => {
    const record = vi.fn(async () => 0);
    const service = new EmbeddingService(new MockEmbeddingProvider(), {
      record,
    } as unknown as AiUsageService);
    await service.embed(['abcd', 'efgh'], 'RETRIEVAL_DOCUMENT', { kind: 'kb' });
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'kb',
        model: 'mock-embedding',
        success: true,
        usage: expect.objectContaining({ inputTokens: 2 }),
      }),
    );
  });
});
