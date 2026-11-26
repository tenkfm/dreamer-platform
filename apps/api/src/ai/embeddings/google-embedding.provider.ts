import { normalize, type EmbeddingProvider, type EmbeddingTask } from './embedding.types';

/** Gemini's own embedding API: batchEmbedContents, up to 100 texts a request. */
export class GoogleEmbeddingProvider implements EmbeddingProvider {
  readonly name = 'google';

  constructor(
    private readonly opts: {
      baseURL: string;
      apiKey: string;
      model: string;
      dim: number;
      timeoutMs: number;
    },
  ) {}

  get model(): string {
    return this.opts.model;
  }

  get dim(): number {
    return this.opts.dim;
  }

  async embed(texts: string[], task: EmbeddingTask): Promise<number[][]> {
    const out: number[][] = [];
    for (let i = 0; i < texts.length; i += 100) {
      const res = await fetch(`${this.opts.baseURL}/models/${this.opts.model}:batchEmbedContents`, {
        method: 'POST',
        headers: { 'x-goog-api-key': this.opts.apiKey, 'content-type': 'application/json' },
        body: JSON.stringify({
          requests: texts.slice(i, i + 100).map((text) => ({
            model: `models/${this.opts.model}`,
            content: { parts: [{ text }] },
            taskType: task,
            outputDimensionality: this.opts.dim,
          })),
        }),
        signal: AbortSignal.timeout(this.opts.timeoutMs),
      });
      // The status only: the body may echo the request, and the request is a dream.
      if (!res.ok) throw new Error(`embeddings HTTP ${res.status}`);
      const body = (await res.json()) as { embeddings?: Array<{ values: number[] }> };
      const vectors = body.embeddings ?? [];
      if (vectors.length !== Math.min(100, texts.length - i))
        throw new Error('embeddings: count mismatch');
      // A truncated Matryoshka vector is no longer unit length.
      out.push(...vectors.map((v) => normalize(v.values)));
    }
    return out;
  }
}
