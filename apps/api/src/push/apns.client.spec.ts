import { generateKeyPairSync } from 'node:crypto';
import { createServer, type Http2Server, type IncomingHttpHeaders } from 'node:http2';
import type { AddressInfo } from 'node:net';
import { decodeJwt, decodeProtectedHeader } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HttpApnsSender } from './apns.client';

describe('HttpApnsSender', () => {
  let server: Http2Server;
  let url: string;
  const requests: Array<{ headers: IncomingHttpHeaders; body: string }> = [];
  let answers: Array<{ status: number; reason?: string }> = [];

  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

  beforeAll(async () => {
    // Plain-text HTTP/2 (h2c) stands in for Apple's TLS endpoint.
    server = createServer();
    server.on('stream', (stream, headers) => {
      let body = '';
      stream.on('data', (chunk) => (body += chunk));
      stream.on('end', () => {
        requests.push({ headers, body });
        const answer = answers.shift() ?? { status: 200 };
        stream.respond({ ':status': answer.status });
        stream.end(answer.reason ? JSON.stringify({ reason: answer.reason }) : '');
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  const sender = () =>
    new HttpApnsSender({
      keyId: 'KEY123',
      teamId: 'TEAM456',
      privateKey: pem,
      topic: 'com.braincode.dreamer.io',
      hosts: { sandbox: url, production: url },
    });
  const message = {
    token: 'ab'.repeat(32),
    environment: 'sandbox' as const,
    payload: {
      aps: { alert: { title: 'Your dream is ready', body: 'Tap to read what it means.' } },
    },
    collapseId: 'dream-1',
  };

  it('posts the alert to the device with a signed provider token and the app’s topic', async () => {
    const apns = sender();
    answers = [{ status: 200 }];
    expect(await apns.send(message)).toBe('sent');
    const { headers, body } = requests.at(-1)!;
    expect(headers[':path']).toBe(`/3/device/${'ab'.repeat(32)}`);
    expect(headers).toMatchObject({
      'apns-topic': 'com.braincode.dreamer.io',
      'apns-push-type': 'alert',
      'apns-priority': '10',
      'apns-collapse-id': 'dream-1',
    });
    const jwt = String(headers.authorization).replace('bearer ', '');
    expect(decodeProtectedHeader(jwt)).toMatchObject({ alg: 'ES256', kid: 'KEY123' });
    expect(decodeJwt(jwt)).toMatchObject({ iss: 'TEAM456' });
    expect(JSON.parse(body)).toEqual(message.payload);
    await apns.close();
  });

  it('reads Apple’s answers: dead tokens, retries, an expired provider token', async () => {
    const apns = sender();
    answers = [{ status: 410, reason: 'Unregistered' }];
    expect(await apns.send(message)).toBe('invalid_token');
    answers = [{ status: 400, reason: 'BadDeviceToken' }];
    expect(await apns.send(message)).toBe('invalid_token');
    answers = [{ status: 429, reason: 'TooManyRequests' }];
    expect(await apns.send(message)).toBe('retry');
    answers = [{ status: 403, reason: 'ExpiredProviderToken' }, { status: 200 }];
    expect(await apns.send(message)).toBe('sent');
    await apns.close();
  });

  it('a connection failure is a retry, not a crash', async () => {
    const apns = new HttpApnsSender({
      keyId: 'K',
      teamId: 'T',
      privateKey: pem,
      topic: 't',
      hosts: { sandbox: 'http://127.0.0.1:1', production: 'http://127.0.0.1:1' },
    });
    expect(await apns.send(message)).toBe('retry');
    await apns.close();
  });
});
