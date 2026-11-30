import { Injectable } from '@nestjs/common';

import * as argon2 from 'argon2';

import { PASSWORD_POLICY } from '../constants/password-policy.constants.js';

@Injectable()
export class PasswordService {
  validatePassword(password: string): void {
    const length = Array.from(password).length;

    if (
      length < PASSWORD_POLICY.minimumLength ||
      length > PASSWORD_POLICY.maximumLength
    ) {
      throw new Error(
        `Password must contain between ` +
          `${PASSWORD_POLICY.minimumLength} and ` +
          `${PASSWORD_POLICY.maximumLength} characters`,
      );
    }
  }

  async hash(password: string): Promise<string> {
    this.validatePassword(password);

    return argon2.hash(password, {
      type: argon2.argon2id,

      memoryCost: PASSWORD_POLICY.hashing.memoryCost,

      timeCost: PASSWORD_POLICY.hashing.timeCost,

      parallelism: PASSWORD_POLICY.hashing.parallelism,

      hashLength: PASSWORD_POLICY.hashing.hashLength,
    });
  }

  async verify(password: string, passwordHash: string): Promise<boolean> {
    if (Array.from(password).length > PASSWORD_POLICY.maximumLength) {
      return false;
    }

    try {
      return await argon2.verify(passwordHash, password);
    } catch {
      return false;
    }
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
