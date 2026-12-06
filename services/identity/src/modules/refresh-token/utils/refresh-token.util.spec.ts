import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { REFRESH_TOKEN_POLICY } from '../constants/refresh-token.constants.js';

import { InvalidRefreshTokenError } from '../errors/invalid-refresh-token.error.js';

import {
  calculateRefreshTokenExpiration,
  generateRefreshToken,
  hashRefreshToken,
  isValidRefreshToken,
  isValidRefreshTokenHash,
  nextRefreshTokenGeneration,
} from './refresh-token.util.js';

describe('Refresh token utilities', () => {
  describe('generateRefreshToken', () => {
    it('generates a 43-character opaque token', () => {
      const result = generateRefreshToken();

      expect(result.token).toHaveLength(43);

      expect(isValidRefreshToken(result.token)).toBe(true);
    });

    it('generates 256 bits of random token material', () => {
      const result = generateRefreshToken();

      expect(Buffer.from(result.token, 'base64url')).toHaveLength(32);
    });

    it('generates a SHA-256 token hash', () => {
      const result = generateRefreshToken();

      expect(result.tokenHash).toHaveLength(64);

      expect(result.tokenHash).toBe(
        createHash('sha256').update(result.token, 'utf8').digest('hex'),
      );
    });

    it('generates unique tokens', () => {
      const tokens = Array.from(
        { length: 1000 },
        () => generateRefreshToken().token,
      );

      expect(new Set(tokens).size).toBe(1000);
    });

    it('generates unique hashes', () => {
      const hashes = Array.from(
        { length: 1000 },
        () => generateRefreshToken().tokenHash,
      );

      expect(new Set(hashes).size).toBe(1000);
    });

    it('returns an immutable descriptor', () => {
      expect(Object.isFrozen(generateRefreshToken())).toBe(true);
    });

    it('does not return the plaintext token as its hash', () => {
      const result = generateRefreshToken();

      expect(result.tokenHash).not.toBe(result.token);
    });
  });

  describe('isValidRefreshToken', () => {
    it('accepts a generated token', () => {
      expect(isValidRefreshToken(generateRefreshToken().token)).toBe(true);
    });

    it('accepts canonical base64url encoding', () => {
      const token = Buffer.alloc(32).toString('base64url');

      expect(isValidRefreshToken(token)).toBe(true);
    });

    it('rejects noncanonical base64url encoding', () => {
      const token = Buffer.alloc(32).toString('base64url');

      const nonCanonical = `${token.slice(0, -1)}B`;

      expect(isValidRefreshToken(nonCanonical)).toBe(false);
    });

    it.each([
      undefined,
      null,
      true,
      false,
      123,
      {},
      [],
      '',
      ' ',
      'invalid',
      'A'.repeat(42),
      'A'.repeat(44),
      'A'.repeat(10000),
      `${'A'.repeat(42)}=`,
      `${'A'.repeat(42)}+`,
      `${'A'.repeat(42)}/`,
      `${'A'.repeat(42)}\n`,
      `${'A'.repeat(42)}\r`,
      `${'A'.repeat(42)} `,
      `${'A'.repeat(42)}é`,
    ])('rejects invalid token %#', (value) => {
      expect(isValidRefreshToken(value)).toBe(false);
    });
  });

  describe('hashRefreshToken', () => {
    it('returns a deterministic hash', () => {
      const { token } = generateRefreshToken();

      expect(hashRefreshToken(token)).toBe(hashRefreshToken(token));
    });

    it('returns different hashes for different tokens', () => {
      const first = generateRefreshToken();

      const second = generateRefreshToken();

      expect(hashRefreshToken(first.token)).not.toBe(
        hashRefreshToken(second.token),
      );
    });

    it('rejects malformed tokens', () => {
      expect(() => hashRefreshToken('invalid')).toThrow(
        InvalidRefreshTokenError,
      );
    });

    it('does not expose the invalid token in errors', () => {
      const token = 'sensitive-invalid-token';

      expect(() => hashRefreshToken(token)).toThrow(
        'Invalid or expired refresh token',
      );

      expect(() => hashRefreshToken(token)).not.toThrow(token);
    });
  });

  describe('isValidRefreshTokenHash', () => {
    it('accepts generated hashes', () => {
      expect(isValidRefreshTokenHash(generateRefreshToken().tokenHash)).toBe(
        true,
      );
    });

    it.each([
      null,
      undefined,
      123,
      {},
      '',
      'a'.repeat(63),
      'a'.repeat(65),
      'A'.repeat(64),
      'g'.repeat(64),
      `${'a'.repeat(63)}\n`,
    ])('rejects invalid hash %#', (value) => {
      expect(isValidRefreshTokenHash(value)).toBe(false);
    });
  });

  describe('calculateRefreshTokenExpiration', () => {
    const day = 24 * 60 * 60 * 1000;

    const now = new Date('2026-01-01T00:00:00.000Z');

    function createInput() {
      return {
        now,

        sessionExpiresAt: new Date(now.getTime() + 7 * day),

        sessionAbsoluteExpiresAt: new Date(now.getTime() + 30 * day),

        familyExpiresAt: new Date(now.getTime() + 30 * day),
      };
    }

    it('applies the inactivity timeout', () => {
      const result = calculateRefreshTokenExpiration(createInput());

      expect(result.getTime()).toBe(
        now.getTime() + REFRESH_TOKEN_POLICY.inactivityTimeoutMs,
      );
    });

    it('does not exceed session expiration', () => {
      const sessionExpiresAt = new Date(now.getTime() + 2 * day);

      const result = calculateRefreshTokenExpiration({
        ...createInput(),
        sessionExpiresAt,
      });

      expect(result).toEqual(sessionExpiresAt);
    });

    it('does not exceed absolute session expiration', () => {
      const absolute = new Date(now.getTime() + day);

      const result = calculateRefreshTokenExpiration({
        ...createInput(),

        sessionExpiresAt: absolute,

        sessionAbsoluteExpiresAt: absolute,
      });

      expect(result).toEqual(absolute);
    });

    it('does not exceed family expiration', () => {
      const familyExpiresAt = new Date(now.getTime() + day);

      const result = calculateRefreshTokenExpiration({
        ...createInput(),
        familyExpiresAt,
      });

      expect(result).toEqual(familyExpiresAt);
    });

    it('rejects expired sessions', () => {
      expect(() =>
        calculateRefreshTokenExpiration({
          ...createInput(),

          sessionExpiresAt: new Date(now.getTime() - 1),
        }),
      ).toThrow(InvalidRefreshTokenError);
    });

    it('rejects expired families', () => {
      expect(() =>
        calculateRefreshTokenExpiration({
          ...createInput(),

          familyExpiresAt: new Date(now.getTime() - 1),
        }),
      ).toThrow(InvalidRefreshTokenError);
    });

    it('rejects expiration equal to current time', () => {
      expect(() =>
        calculateRefreshTokenExpiration({
          ...createInput(),

          sessionExpiresAt: now,
        }),
      ).toThrow(InvalidRefreshTokenError);
    });

    it('rejects inconsistent session boundaries', () => {
      expect(() =>
        calculateRefreshTokenExpiration({
          ...createInput(),

          sessionAbsoluteExpiresAt: new Date(now.getTime() + day),
        }),
      ).toThrow(RangeError);
    });

    it('rejects invalid dates', () => {
      expect(() =>
        calculateRefreshTokenExpiration({
          ...createInput(),

          now: new Date(Number.NaN),
        }),
      ).toThrow(RangeError);
    });

    it('does not mutate input dates', () => {
      const input = createInput();

      const original = input.sessionExpiresAt.getTime();

      calculateRefreshTokenExpiration(input);

      expect(input.sessionExpiresAt.getTime()).toBe(original);
    });
  });

  describe('nextRefreshTokenGeneration', () => {
    it('increments the initial generation', () => {
      expect(nextRefreshTokenGeneration(0)).toBe(1);
    });

    it('increments an existing generation', () => {
      expect(nextRefreshTokenGeneration(10)).toBe(11);
    });

    it('supports the maximum permitted result', () => {
      expect(
        nextRefreshTokenGeneration(REFRESH_TOKEN_POLICY.maximumGeneration - 1),
      ).toBe(REFRESH_TOKEN_POLICY.maximumGeneration);
    });

    it.each([
      -1,
      -100,
      0.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      REFRESH_TOKEN_POLICY.maximumGeneration,
      Number.MAX_SAFE_INTEGER,
    ])('rejects invalid generation %s', (generation) => {
      expect(() => nextRefreshTokenGeneration(generation)).toThrow(RangeError);
    });
  });
});
