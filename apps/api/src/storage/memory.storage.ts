import type { ObjectStorage } from './object-storage';

/** Tests: an in-memory bucket. */
export class MemoryStorage implements ObjectStorage {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();

  constructor(private readonly baseUrl = 'https://media.test') {}

  async put(key: string, body: Buffer, contentType: string) {
    this.objects.set(key, { body, contentType });
  }
  async get(key: string) {
    return this.objects.get(key)?.body ?? null;
  }
  async delete(key: string) {
    this.objects.delete(key);
  }
  async deletePrefix(prefix: string) {
    const keys = await this.list(prefix);
    keys.forEach((key) => this.objects.delete(key));
    return keys.length;
  }
  async list(prefix: string) {
    return [...this.objects.keys()].filter((key) => key.startsWith(prefix));
  }
  async url(key: string) {
    return `${this.baseUrl}/${key}`;
  }
  async presignPut(key: string) {
    return `${this.baseUrl}/upload/${key}?signature=test`;
  }
  async presignGet(key: string) {
    return `${this.baseUrl}/${key}?signature=test`;
  }
}
