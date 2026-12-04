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

    await expect(
      service.verify(
        'incorrect-password',

        hash,
      ),
    ).resolves.toBe(false);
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

  it('rejects malformed hashes', async () => {
    await expect(
      service.verify(
        password,

        'invalid-hash',
      ),
    ).resolves.toBe(false);
  });

  it('does not rehash current parameters', async () => {
    const hash = await service.hash(password);

    expect(service.needsRehash(hash)).toBe(false);
  });

  it('detects outdated hashing parameters', async () => {
    const oldHash = await argon2.hash(
      password,

      {
        type: argon2.argon2id,

        memoryCost: 8192,

        timeCost: 1,

        parallelism: 1,
      },
    );

    expect(service.needsRehash(oldHash)).toBe(true);
  });
});
