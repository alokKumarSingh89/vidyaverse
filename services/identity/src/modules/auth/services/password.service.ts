import { Inject, Injectable } from '@nestjs/common';

import * as argon2 from 'argon2';

import { PASSWORD_POLICY } from '../constants/password-policy.constants.js';

import { isWellFormedPassword } from '../utils/password-input.util.js';

import { HashConcurrencyService } from './hash-concurrency.service.js';

@Injectable()
export class PasswordService {
  constructor(
    @Inject(HashConcurrencyService)
    private readonly concurrency: HashConcurrencyService,
  ) {}

  validatePassword(password: string): void {
    if (!isWellFormedPassword(password)) {
      throw new Error('Invalid password input');
    }

    const length = Array.from(password).length;

    if (
      length < PASSWORD_POLICY.minimumLength ||
      length > PASSWORD_POLICY.maximumLength
    ) {
      throw new Error(
        `Password must contain between ${PASSWORD_POLICY.minimumLength} and ${PASSWORD_POLICY.maximumLength} characters`,
      );
    }
  }

  async hash(password: string): Promise<string> {
    this.validatePassword(password);

    return this.concurrency.execute(() =>
      argon2.hash(password, {
        type: argon2.argon2id,

        memoryCost: PASSWORD_POLICY.hashing.memoryCost,

        timeCost: PASSWORD_POLICY.hashing.timeCost,

        parallelism: PASSWORD_POLICY.hashing.parallelism,

        hashLength: PASSWORD_POLICY.hashing.hashLength,
      }),
    );
  }

  async verify(password: string, passwordHash: string): Promise<boolean> {
    if (
      !isWellFormedPassword(password) ||
      Array.from(password).length > PASSWORD_POLICY.maximumLength
    ) {
      return false;
    }

    return this.concurrency.execute(async () => {
      try {
        return await argon2.verify(passwordHash, password);
      } catch {
        return false;
      }
    });
  }

  needsRehash(passwordHash: string): boolean {
    if (!passwordHash.startsWith('$argon2id$')) {
      return true;
    }

    try {
      return argon2.needsRehash(passwordHash, {
        memoryCost: PASSWORD_POLICY.hashing.memoryCost,

        timeCost: PASSWORD_POLICY.hashing.timeCost,

        parallelism: PASSWORD_POLICY.hashing.parallelism,
      });
    } catch {
      return true;
    }
  }
}
