import { randomBytes } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { ConfigService } from '@nestjs/config';

import { OutboxEncryptionService } from './outbox-encryption.service.js';

describe('OutboxEncryptionService', () => {
  const config = new ConfigService({
    OUTBOX_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
  });

  const service = new OutboxEncryptionService(config);

  const context = 'verification-record-id';

  it('encrypts and decrypts a token', () => {
    const encrypted = service.encrypt(
      'secret-verification-token',

      context,
    );

    expect(service.decrypt(encrypted, context)).toBe(
      'secret-verification-token',
    );
  });

  it('does not expose plaintext', () => {
    const encrypted = service.encrypt(
      'secret-verification-token',

      context,
    );

    expect(JSON.stringify(encrypted)).not.toContain(
      'secret-verification-token',
    );
  });

  it('uses a different IV for every encryption', () => {
    const first = service.encrypt(
      'same-token',

      context,
    );

    const second = service.encrypt(
      'same-token',

      context,
    );

    expect(first.iv).not.toBe(second.iv);
  });

  it('rejects tampered ciphertext', () => {
    const encrypted = service.encrypt(
      'secret-token',

      context,
    );

    const bytes = Buffer.from(
      encrypted.ciphertext,

      'base64',
    );

    bytes[0] ^= 1;

    expect(() =>
      service.decrypt(
        {
          ...encrypted,

          ciphertext: bytes.toString('base64'),
        },

        context,
      ),
    ).toThrow();
  });

  it('rejects incorrect associated data', () => {
    const encrypted = service.encrypt(
      'secret-token',

      context,
    );

    expect(() =>
      service.decrypt(
        encrypted,

        'another-verification-record',
      ),
    ).toThrow();
  });
});
