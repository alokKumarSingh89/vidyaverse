import { Injectable } from '@nestjs/common';

import type {
  GeneratedRefreshToken,
  RefreshTokenExpirationInput,
} from '../types/refresh-token.types.js';

import {
  calculateRefreshTokenExpiration,
  generateRefreshToken,
  hashRefreshToken,
  isValidRefreshToken,
  nextRefreshTokenGeneration,
} from '../utils/refresh-token.util.js';

@Injectable()
export class RefreshTokenGeneratorService {
  generate(): GeneratedRefreshToken {
    return generateRefreshToken();
  }

  hash(token: string): string {
    return hashRefreshToken(token);
  }

  isValid(token: unknown): token is string {
    return isValidRefreshToken(token);
  }

  calculateExpiration(input: RefreshTokenExpirationInput): Date {
    return calculateRefreshTokenExpiration(input);
  }

  nextGeneration(generation: number): number {
    return nextRefreshTokenGeneration(generation);
  }
}
