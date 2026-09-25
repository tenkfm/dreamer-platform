import { Injectable } from '@nestjs/common';
import { EncryptionService } from '../crypto/encryption.service';

/**
 * Dream texts and notes are stored encrypted (AES-256-GCM, ENCRYPTION_KEY):
 * a database dump, a backup, the admin or a stray log shows ciphertext, not
 * dreams. Values written before encryption are plain and are read as they
 * are, until `db:encrypt-dreams` rewrites them.
 */
@Injectable()
export class DreamTextCipher {
  constructor(private readonly encryption: EncryptionService) {}

  seal(plain: string): string {
    return plain === '' ? '' : this.encryption.encrypt(plain);
  }

  open(stored: string): string {
    return this.encryption.isEncrypted(stored) ? this.encryption.decrypt(stored) : stored;
  }
}
