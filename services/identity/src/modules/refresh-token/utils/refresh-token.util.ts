import { createHash, randomBytes } from 'node:crypto';

import { REFRESH_TOKEN_POLICY } from '../constants/refresh-token.constants.js';

import { InvalidRefreshTokenError } from '../errors/invalid-refresh-token.error.js';

import type {
  GeneratedRefreshToken,
  RefreshTokenExpirationInput,
} from '../types/refresh-token.types.js';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$(?![\s\S])/;

const TOKEN_HASH_PATTERN = /^[a-f0-9]{64}$(?![\s\S])/;

export function isValidRefreshToken(value: unknown): value is string {
  if (
    typeof value !== 'string' ||
    value.length !== REFRESH_TOKEN_POLICY.encodedTokenLength ||
    !TOKEN_PATTERN.test(value)
  ) {
    return false;
  }

  const decoded = Buffer.from(value, REFRESH_TOKEN_POLICY.tokenEncoding);

  return (
    decoded.length === REFRESH_TOKEN_POLICY.randomBytes &&
    decoded.toString(REFRESH_TOKEN_POLICY.tokenEncoding) === value
  );
}

export function isValidRefreshTokenHash(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length === REFRESH_TOKEN_POLICY.tokenHashLength &&
    TOKEN_HASH_PATTERN.test(value)
  );
}

export function hashRefreshToken(token: string): string {
  if (!isValidRefreshToken(token)) {
    throw new InvalidRefreshTokenError();
  }

  return createHash(REFRESH_TOKEN_POLICY.hashAlgorithm)
    .update(token, 'utf8')
    .digest(REFRESH_TOKEN_POLICY.hashEncoding);
}

export function generateRefreshToken(): GeneratedRefreshToken {
  const token = randomBytes(REFRESH_TOKEN_POLICY.randomBytes).toString(
    REFRESH_TOKEN_POLICY.tokenEncoding,
  );

  return Object.freeze({
    token,

    tokenHash: hashRefreshToken(token),
  });
}

export function calculateRefreshTokenExpiration(
  input: RefreshTokenExpirationInput,
): Date {
  const { now, sessionExpiresAt, sessionAbsoluteExpiresAt, familyExpiresAt } =
    input;

  const timestamps = [
    now,
    sessionExpiresAt,
    sessionAbsoluteExpiresAt,
    familyExpiresAt,
  ].map((value) => (value instanceof Date ? value.getTime() : Number.NaN));

  if (timestamps.some((value) => !Number.isFinite(value))) {
    throw new RangeError('Invalid refresh token expiration input');
  }

  const nowMs = now.getTime();

  if (sessionExpiresAt.getTime() > sessionAbsoluteExpiresAt.getTime()) {
    throw new RangeError('Invalid session expiration boundaries');
  }

  const expiresAt = new Date(
    Math.min(
      nowMs + REFRESH_TOKEN_POLICY.inactivityTimeoutMs,

      sessionExpiresAt.getTime(),

      sessionAbsoluteExpiresAt.getTime(),

      familyExpiresAt.getTime(),
    ),
  );

  if (!Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= nowMs) {
    throw new InvalidRefreshTokenError();
  }

  return expiresAt;
}

export function nextRefreshTokenGeneration(generation: number): number {
  if (
    !Number.isSafeInteger(generation) ||
    generation < REFRESH_TOKEN_POLICY.initialGeneration ||
    generation >= REFRESH_TOKEN_POLICY.maximumGeneration
  ) {
    throw new RangeError('Invalid refresh token generation');
  }

  return generation + 1;
}
