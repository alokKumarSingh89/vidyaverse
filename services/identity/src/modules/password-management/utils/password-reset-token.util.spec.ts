import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { PASSWORD_RESET_POLICY } from '../constants/password-reset.constants.js';

import { InvalidPasswordResetTokenError } from '../errors/invalid-password-reset-token.error.js';

import {
  calculatePasswordResetTokenExpiration,
  generatePasswordResetToken,
  hashPasswordResetToken,
  isValidPasswordResetToken,
  isValidPasswordResetTokenHash,
} from './password-reset-token.util.js';

describe('Password reset token utilities', () => {
  describe('generatePasswordResetToken', () => {
    it('generates a valid token', () => {
      const result = generatePasswordResetToken();

      expect(result.token).toHaveLength(43);

      expect(isValidPasswordResetToken(result.token)).toBe(true);
    });

    it('generates 256 bits of token material', () => {
      const { token } = generatePasswordResetToken();

      expect(Buffer.from(token, 'base64url').length).toBe(32);
    });

    it('generates a SHA-256 hash', () => {
      const result = generatePasswordResetToken();

      expect(result.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    });

    it('generates matching token and hash', () => {
      const result = generatePasswordResetToken();

      expect(result.tokenHash).toBe(hashPasswordResetToken(result.token));
    });

    it('does not return the raw token as its hash', () => {
      const result = generatePasswordResetToken();

      expect(result.tokenHash).not.toBe(result.token);
    });

    it('generates unique tokens', () => {
      const tokens = Array.from(
        { length: 1_000 },

        () => generatePasswordResetToken().token,
      );

      expect(new Set(tokens).size).toBe(1_000);
    });

    it('returns an immutable result', () => {
      expect(Object.isFrozen(generatePasswordResetToken())).toBe(true);
    });
  });

  describe('isValidPasswordResetToken', () => {
    it('accepts a generated token', () => {
      expect(
        isValidPasswordResetToken(generatePasswordResetToken().token),
      ).toBe(true);
    });

    it.each([
      undefined,
      null,
      123,
      {},
      [],
      '',
      'a',
      'a'.repeat(42),
      'a'.repeat(44),
      '+'.repeat(43),
      '/'.repeat(43),
      '='.repeat(43),
      ' '.repeat(43),
      'A'.repeat(42) + '\n',
      'A'.repeat(42) + '\r',
    ])('rejects invalid token %j', (value) => {
      expect(isValidPasswordResetToken(value)).toBe(false);
    });

    it('rejects noncanonical Base64URL encoding', () => {
      const canonical = 'A'.repeat(43);

      const noncanonical = 'A'.repeat(42) + 'B';

      expect(
        Buffer.from(canonical, 'base64url').equals(
          Buffer.from(noncanonical, 'base64url'),
        ),
      ).toBe(true);

      expect(isValidPasswordResetToken(canonical)).toBe(true);

      expect(isValidPasswordResetToken(noncanonical)).toBe(false);
    });

    it('rejects padded tokens', () => {
      const { token } = generatePasswordResetToken();

      expect(isValidPasswordResetToken(`${token}=`)).toBe(false);
    });

    it('rejects whitespace around tokens', () => {
      const { token } = generatePasswordResetToken();

      expect(isValidPasswordResetToken(` ${token} `)).toBe(false);
    });
  });

  describe('isValidPasswordResetTokenHash', () => {
    it('accepts lowercase SHA-256 hashes', () => {
      expect(isValidPasswordResetTokenHash('a'.repeat(64))).toBe(true);
    });

    it.each([
      undefined,
      null,
      123,
      '',
      'a'.repeat(63),
      'a'.repeat(65),
      'A'.repeat(64),
      'g'.repeat(64),
      'a'.repeat(63) + '\n',
    ])('rejects invalid hash %j', (value) => {
      expect(isValidPasswordResetTokenHash(value)).toBe(false);
    });
  });

  describe('hashPasswordResetToken', () => {
    it('produces deterministic hashes', () => {
      const { token } = generatePasswordResetToken();

      expect(hashPasswordResetToken(token)).toBe(hashPasswordResetToken(token));
    });

    it('uses SHA-256 over the encoded token', () => {
      const { token } = generatePasswordResetToken();

      const expected = createHash('sha256').update(token, 'utf8').digest('hex');

      expect(hashPasswordResetToken(token)).toBe(expected);
    });

    it('generates different hashes for different tokens', () => {
      const first = generatePasswordResetToken();

      const second = generatePasswordResetToken();

      expect(first.tokenHash).not.toBe(second.tokenHash);
    });

    it.each(['', 'invalid', 'a'.repeat(42), 'a'.repeat(44)])(
      'rejects invalid token before hashing',
      (token) => {
        expect(() => hashPasswordResetToken(token)).toThrow(
          InvalidPasswordResetTokenError,
        );
      },
    );

    it('does not expose invalid token material in errors', () => {
      const token = 'sensitive-invalid-token';

      expect(() => hashPasswordResetToken(token)).toThrow(
        PASSWORD_RESET_POLICY.invalidTokenMessage,
      );

      try {
        hashPasswordResetToken(token);
      } catch (error) {
        expect(String(error)).not.toContain(token);
      }
    });
  });

  describe('calculatePasswordResetTokenExpiration', () => {
    it('expires after 15 minutes', () => {
      const now = new Date('2026-12-06T10:00:00.000Z');

      expect(
        calculatePasswordResetTokenExpiration({
          now,
        }).toISOString(),
      ).toBe('2026-12-06T10:15:00.000Z');
    });

    it('preserves millisecond precision', () => {
      const now = new Date('2026-12-06T10:00:00.123Z');

      expect(
        calculatePasswordResetTokenExpiration({
          now,
        }).toISOString(),
      ).toBe('2026-12-06T10:15:00.123Z');
    });

    it('does not mutate issuance time', () => {
      const now = new Date();

      const original = now.getTime();

      calculatePasswordResetTokenExpiration({
        now,
      });

      expect(now.getTime()).toBe(original);
    });

    it('rejects invalid dates', () => {
      expect(() =>
        calculatePasswordResetTokenExpiration({
          now: new Date(Number.NaN),
        }),
      ).toThrow(RangeError);
    });

    it('rejects date overflow', () => {
      expect(() =>
        calculatePasswordResetTokenExpiration({
          now: new Date(8_640_000_000_000_000),
        }),
      ).toThrow(RangeError);
    });
  });
});
