import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { S3Client } from '@aws-sdk/client-s3';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalStorage } from './local.storage';
import { storageKeys } from './object-storage';
import { R2Storage } from './r2.storage';

const options = {
  endpoint: 'https://account.r2.cloudflarestorage.com',
  accessKeyId: 'AKIDEXAMPLE',
  secretAccessKey: 'secret-example',
  bucket: 'dreamer-media',
  publicBaseUrl: '',
  signedUrlTtlSec: 3600,
};

describe('R2Storage', () => {
  afterEach(() => vi.restoreAllMocks());

  function withS3(
    respond: (command: {
      constructor: { name: string };
      input: Record<string, unknown>;
    }) => unknown,
  ) {
    const sent: Array<{ name: string; input: Record<string, unknown> }> = [];
    // `send` is heavily overloaded; the stub only needs the command.
    const send = vi.spyOn(S3Client.prototype, 'send') as unknown as {
      mockImplementation(fn: (command: unknown) => Promise<unknown>): void;
    };
    send.mockImplementation(async (command: unknown) => {
      const c = command as { constructor: { name: string }; input: Record<string, unknown> };
      sent.push({ name: c.constructor.name, input: c.input });
      return respond(c) as never;
    });
    return sent;
  }

  it('puts objects with their type and an immutable cache', async () => {
    const sent = withS3(() => ({}));
    await new R2Storage(options).put(
      'users/u/dreams/d/image-v1.webp',
      Buffer.from('x'),
      'image/webp',
    );
    expect(sent[0]).toMatchObject({
      name: 'PutObjectCommand',
      input: {
        Bucket: 'dreamer-media',
        Key: 'users/u/dreams/d/image-v1.webp',
        ContentType: 'image/webp',
        CacheControl: expect.stringContaining('immutable'),
      },
    });
  });

  it('answers null for a missing object and rethrows anything else', async () => {
    withS3(() => {
      throw Object.assign(new Error('missing'), { name: 'NoSuchKey' });
    });
    expect(await new R2Storage(options).get('nope')).toBeNull();
    vi.restoreAllMocks();
    withS3(() => {
      throw Object.assign(new Error('denied'), { name: 'AccessDenied' });
    });
    await expect(new R2Storage(options).get('x')).rejects.toThrow('denied');
  });

  it('lists every page and deletes a prefix in batches of 1000', async () => {
    const keys = Array.from({ length: 2500 }, (_, i) => `users/u/f${i}`);
    const sent = withS3((c) => {
      if (c.constructor.name === 'ListObjectsV2Command') {
        const start = c.input.ContinuationToken ? Number(c.input.ContinuationToken) : 0;
        const page = keys.slice(start, start + 1000);
        return {
          Contents: page.map((Key) => ({ Key })),
          IsTruncated: start + 1000 < keys.length,
          NextContinuationToken: String(start + 1000),
        };
      }
      return {};
    });
    expect(await new R2Storage(options).deletePrefix('users/u/')).toBe(2500);
    const deletes = sent.filter((s) => s.name === 'DeleteObjectsCommand');
    expect(deletes.map((d) => (d.input.Delete as { Objects: unknown[] }).Objects.length)).toEqual([
      1000, 1000, 500,
    ]);
    expect(sent.filter((s) => s.name === 'ListObjectsV2Command')).toHaveLength(3);
  });

  it('public media domain for files, signed links otherwise, and signed uploads bound to their size', async () => {
    const pub = new R2Storage({ ...options, publicBaseUrl: 'https://media.dreamer.app/' });
    expect(await pub.url('users/u/a.webp')).toBe('https://media.dreamer.app/users/u/a.webp');
    const signed = await new R2Storage(options).url('users/u/a.webp');
    expect(signed).toMatch(/^https:\/\/.*users\/u\/a\.webp\?.*X-Amz-Signature=/);
    expect(signed).toContain('X-Amz-Expires=3600');
    // Private files (recordings) are signed even with a public domain.
    expect(await pub.presignGet('users/u/recordings/r.m4a', 300)).toContain('X-Amz-Expires=300');
    const upload = await new R2Storage(options).presignPut(
      'users/u/recordings/r.m4a',
      'audio/m4a',
      600,
      480000,
    );
    expect(decodeURIComponent(upload)).toContain('X-Amz-SignedHeaders=content-length;host');
  });
});

describe('LocalStorage', () => {
  let dir: string;
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('keeps files on disk under their keys and serves them through the dev route', async () => {
    dir = mkdtempSync(join(tmpdir(), 'dreamer-storage-'));
    const storage = new LocalStorage(dir, 'http://localhost:3100/v1');
    const key = storageKeys.dreamImage('u1', 'd1', 1);
    await storage.put(key, Buffer.from('image'));
    await storage.put(storageKeys.imageVariant(key, 270), Buffer.from('thumb'));
    expect((await storage.get(key))?.toString()).toBe('image');
    expect(await storage.get('users/u1/none')).toBeNull();
    expect((await storage.list('users/u1/dreams/d1/')).sort()).toEqual(
      [key, storageKeys.imageVariant(key, 270)].sort(),
    );
    expect(await storage.url(key)).toBe(`http://localhost:3100/v1/dev/media/${key}`);
    expect(await storage.presignGet(key)).toBe(`http://localhost:3100/v1/dev/media/${key}`);
    await storage.delete(key);
    expect(await storage.get(key)).toBeNull();
    expect(await storage.deletePrefix('users/u1/')).toBe(1);
    expect(await storage.list('users/u1/')).toEqual([]);
    // A key cannot reach outside the storage folder.
    await expect(storage.put('../../etc/passwd', Buffer.from('x'))).rejects.toThrow(/escapes/);
  });
});
