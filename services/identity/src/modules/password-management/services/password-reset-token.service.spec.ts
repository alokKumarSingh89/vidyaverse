import { beforeEach, describe, expect, it } from 'vitest';

import { InvalidPasswordResetTokenError } from '../errors/invalid-password-reset-token.error.js';

import { PasswordResetTokenService } from './password-reset-token.service.js';

describe('PasswordResetTokenService', () => {
  let service: PasswordResetTokenService;

  beforeEach(() => {
    service = new PasswordResetTokenService();
  });

  it('generates secure password reset tokens', () => {
    const result = service.generate();

    expect(result.token).toHaveLength(43);

    expect(result.tokenHash).toHaveLength(64);
  });

  it('validates generated tokens', () => {
    expect(service.isValid(service.generate().token)).toBe(true);
  });

  it('rejects malformed tokens', () => {
    expect(service.isValid('invalid')).toBe(false);
  });

  it('validates generated hashes', () => {
    expect(service.isValidHash(service.generate().tokenHash)).toBe(true);
  });

  it('rejects malformed hashes', () => {
    expect(service.isValidHash('invalid')).toBe(false);
  });

  it('hashes tokens deterministically', () => {
    const generated = service.generate();

    expect(service.hash(generated.token)).toBe(generated.tokenHash);
  });

  it('rejects hashing malformed tokens', () => {
    expect(() => service.hash('invalid')).toThrow(
      InvalidPasswordResetTokenError,
    );
  });

  it('calculates token expiration', () => {
    const now = new Date();

    const expiresAt = service.calculateExpiration({
      now,
    });

    expect(expiresAt.getTime() - now.getTime()).toBe(900_000);
  });

  it('rejects invalid issuance time', () => {
    expect(() =>
      service.calculateExpiration({
        now: new Date(Number.NaN),
      }),
    ).toThrow(RangeError);
  });
});
