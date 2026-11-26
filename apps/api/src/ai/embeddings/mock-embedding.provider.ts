import { createHash } from 'node:crypto';
import { normalize, type EmbeddingProvider, type EmbeddingTask } from './embedding.types';

/**
 * Deterministic vectors for tests and local development without keys: each word
 * lands in a hashed bucket, so texts that share words are close - enough for the
 * search to behave sensibly on the mock.
 */
export class MockEmbeddingProvider implements EmbeddingProvider {
  readonly name = 'mock';
  readonly model = 'mock-embedding';

  constructor(readonly dim = 64) {}

  // The task does not change a mock vector: a query and its card should meet.
  async embed(texts: string[], _task?: EmbeddingTask): Promise<number[][]> {
    return texts.map((text) => {
      const v = new Array<number>(this.dim).fill(0);
      for (const word of text.toLowerCase().match(/[a-z]{3,}/g) ?? []) {
        const bucket =
          createHash('sha1').update(word.replace(/s$/, '')).digest().readUInt32BE(0) % this.dim;
        v[bucket]! += 1;
      }
      return normalize(v);
    });
  }
}
