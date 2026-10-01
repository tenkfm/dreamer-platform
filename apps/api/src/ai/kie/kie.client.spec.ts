import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HttpKieClient, KieError, MockKieClient } from './kie.client';

describe('HttpKieClient', () => {
  let server: Server;
  let base: string;
  const seen: Array<{ method?: string; url?: string; auth?: string; body: unknown }> = [];
  let recordState = 'generating';

  const readBody = (req: IncomingMessage) =>
    new Promise<unknown>((resolve) => {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => resolve(raw ? JSON.parse(raw) : null));
    });

  beforeAll(async () => {
    server = createServer(async (req, res) => {
      seen.push({
        method: req.method,
        url: req.url,
        auth: req.headers.authorization,
        body: await readBody(req),
      });
      res.setHeader('Content-Type', 'application/json');
      if (req.url === '/api/v1/jobs/createTask') {
        const body = seen.at(-1)!.body as { model: string };
        if (body.model === 'broke')
          return res.end(JSON.stringify({ code: 402, msg: 'Credits insufficient', data: null }));
        return res.end(JSON.stringify({ code: 200, msg: 'success', data: { taskId: 'abc123' } }));
      }
      if (req.url?.startsWith('/api/v1/jobs/recordInfo')) {
        return res.end(
          JSON.stringify({
            code: 200,
            msg: 'success',
            data: {
              taskId: 'abc123',
              state: recordState,
              resultJson: JSON.stringify({ resultUrls: ['https://tempfile.kie.test/a.png'] }),
              failCode: recordState === 'fail' ? '422' : '',
              failMsg: recordState === 'fail' ? 'Content policy' : '',
              // Shape recorded from gpt-image-2 (2026-10-01): a number, set once the task ran.
              creditsConsumed: recordState === 'success' ? 6.0 : null,
            },
          }),
        );
      }
      res.statusCode = 404;
      res.end('{}');
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  it('creates a task with the key, the model, the input and the callback', async () => {
    const client = new HttpKieClient(base, 'kie-key');
    const id = await client.createTask(
      'image-model',
      { prompt: 'a lake' },
      'https://api/cb?secret=s',
    );
    expect(id).toBe('abc123');
    expect(seen.at(-1)).toMatchObject({
      method: 'POST',
      auth: 'Bearer kie-key',
      body: {
        model: 'image-model',
        input: { prompt: 'a lake' },
        callBackUrl: 'https://api/cb?secret=s',
      },
    });
  });

  it('treats a non-200 code in the body as a failure', async () => {
    const error = await new HttpKieClient(base, 'k').createTask('broke', {}, null).catch((e) => e);
    expect(error).toBeInstanceOf(KieError);
    expect(error).toMatchObject({ code: 402, message: 'Credits insufficient' });
  });

  it('reads the task state and its result URLs', async () => {
    const client = new HttpKieClient(base, 'k');
    recordState = 'generating';
    expect((await client.getTask('abc123')).state).toBe('pending');
    recordState = 'success';
    expect(await client.getTask('abc123')).toMatchObject({
      state: 'success',
      resultUrls: ['https://tempfile.kie.test/a.png'],
      failCode: null,
      credits: 6,
    });
    recordState = 'fail';
    expect(await client.getTask('abc123')).toMatchObject({
      state: 'fail',
      failCode: '422',
      failMsg: 'Content policy',
      credits: null,
    });
  });

  it('downloads only over https', async () => {
    await expect(new HttpKieClient(base, 'k').download(`${base}/x.png`)).rejects.toThrow(
      /non-https/,
    );
  });

  it('a network failure is a KieError with code 0', async () => {
    const error = await new HttpKieClient('http://127.0.0.1:1', 'k').getTask('x').catch((e) => e);
    expect(error).toMatchObject({ code: 0 });
  });
});

describe('MockKieClient', () => {
  it('finishes at once with a 1080x1920 pastel image', async () => {
    const client = new MockKieClient();
    const id = await client.createTask('m', {});
    const info = await client.getTask(id);
    expect(info.state).toBe('success');
    const { body, contentType } = await client.download(info.resultUrls[0]!);
    expect(contentType).toBe('image/png');
    const sharp = (await import('sharp')).default;
    expect(await sharp(body).metadata()).toMatchObject({ width: 1080, height: 1920 });
  });
});
