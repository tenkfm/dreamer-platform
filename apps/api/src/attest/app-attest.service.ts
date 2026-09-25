import { randomBytes } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { AttestChallenge, RegisterAttestKey } from '@dreamer/shared';
import { ATTEST_HEADERS } from '@dreamer/shared';
import type { Request } from 'express';
import { AppException } from '../common/errors/app-exception';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import {
  AttestationError,
  requestClientData,
  verifyAssertion,
  verifyAttestation,
} from './app-attest.verify';

const CHALLENGE_TTL_SEC = 300;

/** Apple's root and our app id (`<team>.<bundle>`); null root = attestation not configured. */
export interface AppAttestSettings {
  rootPem: string | null;
  appId: string;
}
export const APP_ATTEST_SETTINGS = Symbol('APP_ATTEST_SETTINGS');

export type AttestResult = { ok: true } | { ok: false; reason: string };

/**
 * App Attest (BE-10.3): a device proves it runs our app from the App Store.
 * Once per key: challenge -> attestation, verified against Apple's root and
 * stored. Then every costly request carries an assertion signed by that key
 * over the method, path and body, with a counter that only goes up.
 */
@Injectable()
export class AppAttestService {
  private readonly logger = new Logger(AppAttestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    @Inject(APP_ATTEST_SETTINGS) private readonly settings: AppAttestSettings,
  ) {}

  private appId(): string {
    return this.settings.appId;
  }

  async challenge(userId: string): Promise<AttestChallenge> {
    const challenge = randomBytes(32).toString('base64url');
    await this.redis.client.set(`attest:challenge:${challenge}`, userId, 'EX', CHALLENGE_TTL_SEC);
    return { challenge, expiresAt: new Date(Date.now() + CHALLENGE_TTL_SEC * 1000).toISOString() };
  }

  async register(userId: string, input: RegisterAttestKey): Promise<void> {
    // One use, and only by whoever asked for it.
    const owner = await this.redis.client.getdel(`attest:challenge:${input.challenge}`);
    if (owner !== userId)
      throw new AppException('ATTESTATION_REQUIRED', 'Unknown or expired challenge');
    const rootPem = this.settings.rootPem;
    if (!rootPem)
      throw new AppException('ATTESTATION_REQUIRED', 'Attestation is not configured on the server');
    try {
      const attested = verifyAttestation({
        attestation: Buffer.from(input.attestation, 'base64'),
        keyId: input.keyId,
        challenge: input.challenge,
        appId: this.appId(),
        rootPem,
      });
      await this.prisma.appAttestKey.upsert({
        where: { keyId: input.keyId },
        create: { keyId: input.keyId, userId, ...attested },
        update: { userId, ...attested, counter: 0 },
      });
    } catch (error) {
      if (!(error instanceof AttestationError)) throw error;
      this.logger.warn(`Attestation refused for user ${userId}: ${error.message}`);
      throw new AppException('ATTESTATION_REQUIRED', 'The device could not be attested');
    }
  }

  /** Checks a request's assertion and moves the key's counter forward. */
  async check(req: Request & { rawBody?: Buffer }, userId: string): Promise<AttestResult> {
    const keyId = req.header(ATTEST_HEADERS.keyId);
    const assertion = req.header(ATTEST_HEADERS.assertion);
    if (!keyId || !assertion) return { ok: false, reason: 'no assertion' };
    const key = await this.prisma.appAttestKey.findUnique({ where: { keyId } });
    if (!key || key.userId !== userId) return { ok: false, reason: 'unknown key' };
    try {
      const counter = verifyAssertion({
        assertion: Buffer.from(assertion, 'base64'),
        clientData: requestClientData(req.method, req.originalUrl, req.rawBody),
        publicKeyPem: key.publicKeyPem,
        appId: this.appId(),
        lastCounter: key.counter,
      });
      // Only forward: two requests racing with one counter - the second loses.
      const moved = await this.prisma.appAttestKey.updateMany({
        where: { keyId, counter: { lt: counter } },
        data: { counter, lastUsedAt: new Date() },
      });
      return moved.count === 1
        ? { ok: true }
        : { ok: false, reason: 'counter did not increase (replay)' };
    } catch (error) {
      if (error instanceof AttestationError) return { ok: false, reason: error.message };
      throw error;
    }
  }
}
