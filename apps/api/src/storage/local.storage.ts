import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type { ObjectStorage } from './object-storage';

/**
 * Local development without R2: files under apps/api/.storage (git-ignored),
 * served by the dev-only media route. Never used in production.
 */
export class LocalStorage implements ObjectStorage {
  constructor(
    private readonly root: string,
    private readonly publicBase: string,
  ) {}

  private path(key: string): string {
    const full = join(this.root, key);
    if (relative(this.root, full).startsWith('..')) throw new Error('Key escapes the storage root');
    return full;
  }

  async put(key: string, body: Buffer) {
    const file = this.path(key);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
  }
  async get(key: string) {
    try {
      return readFileSync(this.path(key));
    } catch {
      return null;
    }
  }
  async delete(key: string) {
    rmSync(this.path(key), { force: true });
  }
  async deletePrefix(prefix: string) {
    const keys = await this.list(prefix);
    keys.forEach((key) => rmSync(this.path(key), { force: true }));
    return keys.length;
  }
  async list(prefix: string) {
    const out: string[] = [];
    const walk = (dir: string) => {
      let entries: string[] = [];
      try {
        entries = readdirSync(dir);
      } catch {
        return;
      }
      for (const entry of entries) {
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) walk(full);
        else out.push(relative(this.root, full).split('\\').join('/'));
      }
    };
    walk(this.root);
    return out.filter((key) => key.startsWith(prefix));
  }
  async url(key: string) {
    return `${this.publicBase}/dev/media/${key}`;
  }
  async presignPut(key: string) {
    return `${this.publicBase}/dev/media/${key}`;
  }
  async presignGet(key: string) {
    return `${this.publicBase}/dev/media/${key}`;
  }
}
