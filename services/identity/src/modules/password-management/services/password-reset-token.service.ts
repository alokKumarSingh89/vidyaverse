import { Injectable } from '@nestjs/common';

import type {
  GeneratedPasswordResetToken,
  PasswordResetTokenExpirationInput,
} from '../types/password-reset.types.js';

import {
  calculatePasswordResetTokenExpiration,
  generatePasswordResetToken,
  hashPasswordResetToken,
  isValidPasswordResetToken,
  isValidPasswordResetTokenHash,
} from '../utils/password-reset-token.util.js';

@Injectable()
export class PasswordResetTokenService {
  generate(): GeneratedPasswordResetToken {
    return generatePasswordResetToken();
  }

  hash(token: string): string {
    return hashPasswordResetToken(token);
  }

  isValid(value: unknown): value is string {
    return isValidPasswordResetToken(value);
  }

  isValidHash(value: unknown): value is string {
    return isValidPasswordResetTokenHash(value);
  }

  calculateExpiration(input: PasswordResetTokenExpirationInput): Date {
    return calculatePasswordResetTokenExpiration(input);
  }
}
