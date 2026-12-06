import { randomBytes } from 'node:crypto';

import type { FactoryProvider } from '@nestjs/common';

import { DUMMY_PASSWORD_HASH } from '../constants/login.constants.js';

import { PasswordService } from '../services/password.service.js';

export const dummyPasswordHashProvider: FactoryProvider<string> = {
  provide: DUMMY_PASSWORD_HASH,

  inject: [PasswordService],

  useFactory: async (passwords: PasswordService): Promise<string> => {
    const password = randomBytes(32).toString('base64url');

    return passwords.hash(password);
  },
};
