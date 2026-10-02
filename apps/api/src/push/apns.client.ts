import { connect, constants, type ClientHttp2Session } from 'node:http2';
import { Logger } from '@nestjs/common';
import { importPKCS8, SignJWT } from 'jose';

export type ApnsEnvironment = 'sandbox' | 'production';

export interface ApnsMessage {
  token: string;
  environment: ApnsEnvironment;
  payload: Record<string, unknown>;
  /** Notifications with the same id replace each other on the device. */
  collapseId?: string;
}

/** delivered | the token is dead (delete it) | worth trying again later. */
export type ApnsResult = 'sent' | 'invalid_token' | 'retry';

export interface ApnsSender {
  readonly mock: boolean;
  send(message: ApnsMessage): Promise<ApnsResult>;
  close(): Promise<void>;
}

export const APNS_SENDER = Symbol('APNS_SENDER');

export const APNS_HOSTS: Record<ApnsEnvironment, string> = {
  production: 'https://api.push.apple.com',
  sandbox: 'https://api.sandbox.push.apple.com',
};

/** Apple accepts a provider token for 20-60 minutes; renewing at 50 keeps well inside. */
const TOKEN_TTL_MS = 50 * 60 * 1000;
const INVALID_REASONS = new Set(['BadDeviceToken', 'Unregistered', 'DeviceTokenNotForTopic']);

/**
 * APNs over HTTP/2 with token-based auth (.p8 key): one long-lived session
 * per environment, a provider JWT reused for 50 minutes.
 */
export class HttpApnsSender implements ApnsSender {
  readonly mock = false;
  private readonly logger = new Logger('ApnsSender');
  private sessions = new Map<ApnsEnvironment, ClientHttp2Session>();
  private jwt: { value: string; at: number } | null = null;

  constructor(
    private readonly options: {
      keyId: string;
      teamId: string;
      privateKey: string;
      topic: string;
      hosts?: Record<ApnsEnvironment, string>;
    },
  ) {}

  private async providerToken(fresh = false): Promise<string> {
    if (!fresh && this.jwt && Date.now() - this.jwt.at < TOKEN_TTL_MS) return this.jwt.value;
    const key = await importPKCS8(this.options.privateKey.replace(/\\n/g, '\n'), 'ES256');
    const value = await new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: this.options.keyId })
      .setIssuer(this.options.teamId)
      .setIssuedAt()
      .sign(key);
    this.jwt = { value, at: Date.now() };
    return value;
  }

  private session(environment: ApnsEnvironment): ClientHttp2Session {
    const open = this.sessions.get(environment);
    if (open && !open.closed && !open.destroyed) return open;
    const session = connect((this.options.hosts ?? APNS_HOSTS)[environment]);
    session.on('error', () => this.sessions.delete(environment));
    session.on('goaway', () => this.sessions.delete(environment));
    session.on('close', () => this.sessions.delete(environment));
    this.sessions.set(environment, session);
    return session;
  }

  private request(message: ApnsMessage, jwt: string): Promise<{ status: number; reason?: string }> {
    return new Promise((resolve, reject) => {
      const req = this.session(message.environment).request({
        [constants.HTTP2_HEADER_METHOD]: 'POST',
        [constants.HTTP2_HEADER_PATH]: `/3/device/${message.token}`,
        authorization: `bearer ${jwt}`,
        'apns-topic': this.options.topic,
        'apns-push-type': 'alert',
        'apns-priority': '10',
        ...(message.collapseId ? { 'apns-collapse-id': message.collapseId } : {}),
      });
      req.setTimeout(10_000, () => req.close(constants.NGHTTP2_CANCEL));
      let status = 0;
      let body = '';
      req.on('response', (headers) => (status = Number(headers[constants.HTTP2_HEADER_STATUS])));
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        let reason: string | undefined;
        try {
          reason = body ? (JSON.parse(body) as { reason?: string }).reason : undefined;
        } catch {
          reason = undefined;
        }
        resolve({ status, reason });
      });
      req.on('error', reject);
      req.end(JSON.stringify(message.payload));
    });
  }

  async send(message: ApnsMessage): Promise<ApnsResult> {
    let response: { status: number; reason?: string };
    try {
      response = await this.request(message, await this.providerToken());
      // Apple rejected our provider token (clock, rotation): sign a new one once.
      if (response.status === 403 && response.reason === 'ExpiredProviderToken')
        response = await this.request(message, await this.providerToken(true));
    } catch {
      return 'retry';
    }
    if (response.status === 200) return 'sent';
    // Apple's reason, never the token: BadDeviceToken is most often a sandbox
    // token registered as production (or back), DeviceTokenNotForTopic another bundle id.
    this.logger.warn(
      `APNs refused a ${message.environment} push: ${response.status} ${response.reason ?? 'no reason'}`,
    );
    if (response.status === 410 || INVALID_REASONS.has(response.reason ?? ''))
      return 'invalid_token';
    return 'retry';
  }

  async close(): Promise<void> {
    for (const session of this.sessions.values()) session.close();
    this.sessions.clear();
  }
}

/** Without APNs keys: nothing leaves the machine; what would have been sent is kept for tests. */
export class MockApnsSender implements ApnsSender {
  readonly mock = true;
  readonly sent: ApnsMessage[] = [];

  async send(message: ApnsMessage): Promise<ApnsResult> {
    this.sent.push(message);
    return 'sent';
  }

  async close(): Promise<void> {}
}
