import { createHash, randomBytes } from 'node:crypto';

import { PASSWORD_RESET_POLICY } from '../constants/password-reset.constants.js';

import { InvalidPasswordResetTokenError } from '../errors/invalid-password-reset-token.error.js';

import type {
  GeneratedPasswordResetToken,
  PasswordResetTokenExpirationInput,
} from '../types/password-reset.types.js';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const TOKEN_HASH_PATTERN = /^[a-f0-9]{64}$/;

export function isValidPasswordResetToken(value: unknown): value is string {
  if (
    typeof value !== 'string' ||
    value.length !== PASSWORD_RESET_POLICY.encodedTokenLength ||
    !TOKEN_PATTERN.test(value)
  ) {
    return false;
  }

  const decoded = Buffer.from(value, PASSWORD_RESET_POLICY.tokenEncoding);

  return (
    decoded.length === PASSWORD_RESET_POLICY.randomBytes &&
    decoded.toString(PASSWORD_RESET_POLICY.tokenEncoding) === value
  );
}

export function isValidPasswordResetTokenHash(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length === PASSWORD_RESET_POLICY.tokenHashLength &&
    TOKEN_HASH_PATTERN.test(value)
  );
}

export function hashPasswordResetToken(token: string): string {
  if (!isValidPasswordResetToken(token)) {
    throw new InvalidPasswordResetTokenError();
  }

  return createHash(PASSWORD_RESET_POLICY.hashAlgorithm)
    .update(token, 'utf8')
    .digest(PASSWORD_RESET_POLICY.hashEncoding);
}

export function generatePasswordResetToken(): GeneratedPasswordResetToken {
  const token = randomBytes(PASSWORD_RESET_POLICY.randomBytes).toString(
    PASSWORD_RESET_POLICY.tokenEncoding,
  );

  return Object.freeze({
    token,

    tokenHash: hashPasswordResetToken(token),
  });
}

export function calculatePasswordResetTokenExpiration(
  input: PasswordResetTokenExpirationInput,
): Date {
  if (!(input.now instanceof Date) || !Number.isFinite(input.now.getTime())) {
    throw new RangeError('Invalid password reset token issuance time');
  }

  const expiresAt = new Date(
    input.now.getTime() + PASSWORD_RESET_POLICY.tokenTtlMs,
  );

  if (
    !Number.isFinite(expiresAt.getTime()) ||
    expiresAt.getTime() <= input.now.getTime()
  ) {
    throw new RangeError('Invalid password reset token expiration');
  }

  return expiresAt;
}
