/** Gemini's task types: a stored text and a search for it are embedded differently. */
export type EmbeddingTask = 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY';

export interface EmbeddingProvider {
  readonly name: string;
  readonly model: string;
  readonly dim: number;
  /** One unit-length vector per text, in order. */
  embed(texts: string[], task: EmbeddingTask): Promise<number[][]>;
}

export function normalize(vector: number[]): number[] {
  const norm = Math.sqrt(vector.reduce((sum, x) => sum + x * x, 0));
  return norm ? vector.map((x) => x / norm) : vector;
}

/** Cosine of two unit-length vectors. */
export function dot(a: readonly number[], b: readonly number[]): number {
  let sum = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) sum += a[i]! * b[i]!;
  return sum;
}
