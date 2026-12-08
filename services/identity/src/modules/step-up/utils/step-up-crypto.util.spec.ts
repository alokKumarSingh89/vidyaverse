import { describe, expect, it } from 'vitest';

import {
  generateStepUpOtp,
  generateStepUpAuthorization,
  hashStepUpOtp,
  hashStepUpAuthorization,
  isStepUpOtp,
  isStepUpAuthorization,
  equalStepUpHashes,
} from './step-up-crypto.util.js';

const secret = Buffer.alloc(32, 1);

const challengeId = '123e4567-e89b-42d3-a456-426614174000';

describe('step-up cryptographic utilities', () => {
  it('generates six-digit OTPs', () => {
    for (let index = 0; index < 100; index++) {
      expect(generateStepUpOtp()).toMatch(/^[0-9]{6}$/);
    }
  });

  it('generates valid authorization tokens', () => {
    const token = generateStepUpAuthorization();

    expect(isStepUpAuthorization(token)).toBe(true);
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
  });

  it('generates independent authorization tokens', () => {
    expect(generateStepUpAuthorization()).not.toBe(
      generateStepUpAuthorization(),
    );
  });

  it.each([
    '',
    '12345',
    '1234567',
    'abcdef',
    '12345a',
    '123456 ',
    null,
    undefined,
    123456,
  ])('rejects invalid OTP input: %s', (value) => {
    expect(isStepUpOtp(value)).toBe(false);
  });

  it('accepts OTPs containing leading zeroes', () => {
    expect(isStepUpOtp('000123')).toBe(true);
  });

  it('generates deterministic keyed OTP hashes', () => {
    const first = hashStepUpOtp(secret, challengeId, '123456');

    const second = hashStepUpOtp(secret, challengeId, '123456');

    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(first).toBe(second);
  });

  it('binds OTP hashes to their challenge', () => {
    expect(hashStepUpOtp(secret, challengeId, '123456')).not.toBe(
      hashStepUpOtp(secret, 'another-challenge', '123456'),
    );
  });

  it('rejects weak cryptographic keys', () => {
    expect(() => hashStepUpOtp(Buffer.alloc(8), challengeId, '123456')).toThrow(
      'Invalid step-up cryptographic key',
    );
  });

  it('rejects invalid OTP formats during hashing', () => {
    expect(() => hashStepUpOtp(secret, challengeId, '123')).toThrow(
      'Invalid OTP format',
    );
  });

  it('hashes authorization tokens', () => {
    const token = generateStepUpAuthorization();

    expect(hashStepUpAuthorization(secret, token)).toMatch(/^[a-f0-9]{64}$/);
  });

  it('rejects malformed authorization tokens', () => {
    expect(() => hashStepUpAuthorization(secret, 'invalid')).toThrow(
      'Invalid authorization format',
    );
  });

  it('compares matching hashes', () => {
    const hash = hashStepUpOtp(secret, challengeId, '123456');

    expect(equalStepUpHashes(hash, hash)).toBe(true);
  });

  it('rejects different hashes', () => {
    expect(
      equalStepUpHashes(
        hashStepUpOtp(secret, challengeId, '123456'),
        hashStepUpOtp(secret, challengeId, '654321'),
      ),
    ).toBe(false);
  });

  it('rejects malformed hashes', () => {
    expect(equalStepUpHashes('invalid', 'invalid')).toBe(false);
  });
});
