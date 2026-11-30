import { beforeEach, describe, expect, it } from 'vitest';

import * as argon2 from 'argon2';

import { PasswordService } from './password.service.js';

describe('PasswordService', () => {
  let service: PasswordService;

  const validPassword = 'learning-is-a-journey';

  beforeEach(() => {
    service = new PasswordService();
  });

  it('generates an Argon2id hash', async () => {
    const hash = await service.hash(validPassword);

    expect(hash).toMatch(/^\$argon2id\$/);

    expect(hash).not.toBe(validPassword);

    expect(hash).not.toContain(validPassword);
  });

  it('verifies a correct password', async () => {
    const hash = await service.hash(validPassword);

    await expect(service.verify(validPassword, hash)).resolves.toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await service.hash(validPassword);

    await expect(service.verify('incorrect-password', hash)).resolves.toBe(
      false,
    );
  });

  it('generates different hashes for the same password', async () => {
    const first = await service.hash(validPassword);

    const second = await service.hash(validPassword);

    expect(first).not.toBe(second);
  });

  it('rejects passwords shorter than 15 characters', async () => {
    await expect(service.hash('short-password')).rejects.toThrow(
      'Password must contain between',
    );
  });

  it('rejects passwords longer than 128 characters', async () => {
    await expect(service.hash('a'.repeat(129))).rejects.toThrow(
      'Password must contain between',
    );
  });

  it('accepts passwords containing spaces', async () => {
    const password = 'Learning is a wonderful journey';

    const hash = await service.hash(password);

    await expect(service.verify(password, hash)).resolves.toBe(true);
  });

  it('preserves Unicode passwords', async () => {
    const password = 'ज्ञान और शिक्षा की सुंदर यात्रा';

    const hash = await service.hash(password);

    await expect(service.verify(password, hash)).resolves.toBe(true);
  });

  it('rejects malformed password hashes', async () => {
    await expect(service.verify(validPassword, 'invalid-hash')).resolves.toBe(
      false,
    );
  });

  it('does not require rehashing for current parameters', async () => {
    const hash = await service.hash(validPassword);

    expect(service.needsRehash(hash)).toBe(false);
  });

  it('detects outdated hashing parameters', async () => {
    const oldHash = await argon2.hash(validPassword, {
      type: argon2.argon2id,

      memoryCost: 8192,

      timeCost: 1,

      parallelism: 1,
    });

    expect(service.needsRehash(oldHash)).toBe(true);
  });
});
