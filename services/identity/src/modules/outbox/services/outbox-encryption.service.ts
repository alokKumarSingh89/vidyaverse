import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

export interface EncryptedValue {
  version: 1;
  iv: string;
  ciphertext: string;
  authTag: string;
}

@Injectable()
export class OutboxEncryptionService {
  private readonly key: Buffer;

  constructor(
    @Inject(ConfigService)
    config: ConfigService,
  ) {
    this.key = Buffer.from(
      config.getOrThrow<string>('OUTBOX_ENCRYPTION_KEY'),
      'base64',
    );

    if (this.key.length !== 32) {
      throw new Error('Invalid outbox encryption key');
    }
  }

  encrypt(value: string, context: string): EncryptedValue {
    const iv = randomBytes(12);

    const cipher = createCipheriv('aes-256-gcm', this.key, iv);

    cipher.setAAD(Buffer.from(context, 'utf8'));

    const ciphertext = Buffer.concat([
      cipher.update(value, 'utf8'),
      cipher.final(),
    ]);

    return {
      version: 1,

      iv: iv.toString('base64'),

      ciphertext: ciphertext.toString('base64'),

      authTag: cipher.getAuthTag().toString('base64'),
    };
  }

  decrypt(encrypted: EncryptedValue, context: string): string {
    if (encrypted.version !== 1) {
      throw new Error('Unsupported encrypted value version');
    }

    const decipher = createDecipheriv(
      'aes-256-gcm',

      this.key,

      Buffer.from(encrypted.iv, 'base64'),

      {
        authTagLength: 16,
      },
    );

    decipher.setAAD(Buffer.from(context, 'utf8'));

    decipher.setAuthTag(Buffer.from(encrypted.authTag, 'base64'));

    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(encrypted.ciphertext, 'base64')),

      decipher.final(),
    ]);

    return plaintext.toString('utf8');
  }
}
