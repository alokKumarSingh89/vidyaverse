import { randomBytes } from 'node:crypto';

import type { FactoryProvider } from '@nestjs/common';

import * as argon2 from 'argon2';

import { DUMMY_PASSWORD_HASH } from '../constants/login.constants.js';

export const dummyPasswordHashProvider: FactoryProvider<string> = {
  provide: DUMMY_PASSWORD_HASH,

  useFactory: async (): Promise<string> => {
    const password = randomBytes(32).toString('base64url');

    return argon2.hash(password, {
      type: argon2.argon2id,

      memoryCost: 19_456,

      timeCost: 2,

      parallelism: 1,

      hashLength: 32,
    });
  },
};
