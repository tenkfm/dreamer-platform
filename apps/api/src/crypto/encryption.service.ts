import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';

const VERSION = 'v1';

/**
 * AES-256-GCM for data at rest that must be readable again (Apple refresh
 * tokens, dream texts and notes - BE-10.2). Output: `v1:<iv>:<tag>:<ciphertext>`,
 * base64url. The version prefix lets a future key rotation re-encrypt lazily.
 *
 * ENCRYPTION_KEY (32 bytes, base64) is mandatory in production (env schema).
 * Locally a key is derived from JWT_SECRET so the stack runs without one -
 * never meaningful for real data.
 */
@Injectable()
export class EncryptionService {
  private readonly logger = new Logger(EncryptionService.name);
  private readonly key: Buffer;

  constructor(config: AppConfigService) {
    const configured = config.get('ENCRYPTION_KEY');
    if (configured) {
      const key = Buffer.from(configured, 'base64');
      if (key.length !== 32) throw new Error('ENCRYPTION_KEY must be 32 bytes, base64-encoded');
      this.key = key;
    } else {
      this.logger.warn('ENCRYPTION_KEY not set - using a development key derived from JWT_SECRET');
      this.key = createHash('sha256')
        .update(`dev-encryption:${config.get('JWT_SECRET')}`)
        .digest();
    }
  }

  encrypt(plain: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    return [VERSION, iv, cipher.getAuthTag(), data]
      .map((part) => (typeof part === 'string' ? part : part.toString('base64url')))
      .join(':');
  }

  decrypt(sealed: string): string {
    const [version, iv, tag, data] = sealed.split(':');
    if (version !== VERSION || !iv || !tag || data === undefined)
      throw new Error('Not an encrypted value');
    const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(data, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }

  isEncrypted(value: string): boolean {
    return value.startsWith(`${VERSION}:`) && value.split(':').length === 4;
  }
}
