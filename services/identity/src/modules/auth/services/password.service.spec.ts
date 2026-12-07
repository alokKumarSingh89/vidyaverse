import { describe, expect, it } from 'vitest';

import { ConfigService } from '@nestjs/config';

import * as argon2 from 'argon2';

import { PasswordService } from './password.service.js';

import { HashConcurrencyService } from './hash-concurrency.service.js';

describe('PasswordService', () => {
  const concurrency = new HashConcurrencyService(
    new ConfigService({
      PASSWORD_HASH_MAX_CONCURRENCY: 2,
    }),
  );

  const service = new PasswordService(concurrency);

  const password = 'learning-is-a-journey';

  it('generates an Argon2id hash', async () => {
    const hash = await service.hash(password);

    expect(hash).toMatch(/^\$argon2id\$/);
  });

  it('verifies a correct password', async () => {
    const hash = await service.hash(password);

    await expect(service.verify(password, hash)).resolves.toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await service.hash(password);

    await expect(service.verify('incorrect-password', hash)).resolves.toBe(
      false,
    );
  });

  it('generates different salts', async () => {
    const first = await service.hash(password);

    const second = await service.hash(password);

    expect(first).not.toBe(second);
  });

  it('rejects short passwords', async () => {
    await expect(service.hash('short-password')).rejects.toThrow();
  });

  it('rejects oversized passwords', async () => {
    await expect(service.hash('a'.repeat(129))).rejects.toThrow();
  });

  it.each([15, 128])(
    'accepts a password containing %i characters',
    async (length) => {
      const value = 'a'.repeat(length);

      const hash = await service.hash(value);

      await expect(service.verify(value, hash)).resolves.toBe(true);
    },
  );

  it('preserves spaces', async () => {
    const value = '  learning journey  ';

    const hash = await service.hash(value);

    await expect(service.verify(value, hash)).resolves.toBe(true);

    await expect(service.verify(value.trim(), hash)).resolves.toBe(false);
  });

  it('supports Unicode passwords', async () => {
    const value = 'शिक्षा और ज्ञान की यात्रा';

    const hash = await service.hash(value);

    await expect(service.verify(value, hash)).resolves.toBe(true);
  });

  it('supports supplementary Unicode characters', async () => {
    const value = '🔐'.repeat(15);

    const hash = await service.hash(value);

    await expect(service.verify(value, hash)).resolves.toBe(true);
  });

  it('counts Unicode code points instead of UTF-16 units', () => {
    expect(() => service.validatePassword('🔐'.repeat(128))).not.toThrow();

    expect(() => service.validatePassword('🔐'.repeat(129))).toThrow();
  });

  it.each([
    'learning-is-a-journey\uD800',
    'learning-is-a-journey\uDC00',
    'learning-is-a-journey\uDC00\uD800',
  ])('rejects malformed Unicode during hashing', async (value) => {
    await expect(service.hash(value)).rejects.toThrow('Invalid password input');
  });

  it('rejects malformed Unicode during verification', async () => {
    const value = 'learning-is-a-journey\uFFFD';

    const hash = await service.hash(value);

    await expect(
      service.verify('learning-is-a-journey\uD800', hash),
    ).resolves.toBe(false);

    await expect(service.verify(value, hash)).resolves.toBe(true);
  });

  it('does not silently normalize Unicode passwords', async () => {
    const value = 'learning-password-\u00E9';

    const hash = await service.hash(value);

    await expect(
      service.verify('learning-password-e\u0301', hash),
    ).resolves.toBe(false);
  });

  it('rejects oversized passwords during verification', async () => {
    const hash = await service.hash(password);

    await expect(service.verify('a'.repeat(129), hash)).resolves.toBe(false);
  });

  it('rejects malformed hashes', async () => {
    await expect(service.verify(password, 'invalid-hash')).resolves.toBe(false);
  });

  it('does not rehash current parameters', async () => {
    const hash = await service.hash(password);

    expect(service.needsRehash(hash)).toBe(false);
  });

  it('detects outdated hashing parameters', async () => {
    const oldHash = await argon2.hash(password, {
      type: argon2.argon2id,

      memoryCost: 8192,

      timeCost: 1,

      parallelism: 1,
    });

    expect(service.needsRehash(oldHash)).toBe(true);
  });

  it('detects unsupported hashing algorithms', async () => {
    const oldHash = await argon2.hash(password, {
      type: argon2.argon2i,
    });

    expect(service.needsRehash(oldHash)).toBe(true);
  });

  it('requires rehashing for an invalid hash', () => {
    expect(service.needsRehash('invalid-hash')).toBe(true);
  });
});
