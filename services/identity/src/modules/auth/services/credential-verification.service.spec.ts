import { randomUUID } from 'node:crypto';

import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { UserStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import { HashConcurrencyService } from './hash-concurrency.service.js';

import { PasswordService } from './password.service.js';

import { CredentialVerificationService } from './credential-verification.service.js';

describe('CredentialVerificationService', () => {
  const password = 'VidyaVerse-secure-password-2026';

  const userId = randomUUID();

  const credentialId = randomUUID();

  const passwordChangedAt = new Date();

  const findUnique = vi.fn();

  let passwordHash: string;

  let dummyHash: string;

  let concurrency: HashConcurrencyService;

  let passwords: PasswordService;

  let service: CredentialVerificationService;

  beforeAll(async () => {
    const passwordService = new PasswordService(
      new HashConcurrencyService(
        new ConfigService({
          PASSWORD_HASH_MAX_CONCURRENCY: 1,
        }),
      ),
    );

    passwordHash = await passwordService.hash(password);

    dummyHash = await passwordService.hash('dummy-password-not-used-by-users');
  });

  beforeEach(() => {
    vi.resetAllMocks();

    concurrency = new HashConcurrencyService(
      new ConfigService({
        PASSWORD_HASH_MAX_CONCURRENCY: 1,
      }),
    );

    passwords = new PasswordService(concurrency);

    service = new CredentialVerificationService(
      {
        user: {
          findUnique,
        },
      } as unknown as PrismaService,

      dummyHash,

      passwords,
    );
  });

  function createUser(status: UserStatus = UserStatus.ACTIVE) {
    return {
      id: userId,

      status,

      authVersion: 7,

      emailVerifiedAt: new Date(),

      childProfile: null,

      credential: {
        id: credentialId,
        passwordHash,
        passwordChangedAt,
      },
    };
  }

  const validInput = {
    email: 'student@example.com',
    password,
  };

  it('verifies valid credentials', async () => {
    findUnique.mockResolvedValue(createUser());

    await expect(service.verify(validInput)).resolves.toEqual({
      authVersion: 7,
      userId,
      credentialId,
      passwordHash,
      passwordChangedAt,
    });
  });

  it('normalizes email addresses', async () => {
    findUnique.mockResolvedValue(createUser());

    await service.verify({
      ...validInput,

      email: ' STUDENT@EXAMPLE.COM ',
    });

    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          email: 'student@example.com',
        },
      }),
    );
  });

  it('rejects incorrect passwords', async () => {
    findUnique.mockResolvedValue(createUser());

    await expect(
      service.verify({
        ...validInput,

        password: 'incorrect-password',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('uses the dummy hash for unknown users', async () => {
    findUnique.mockResolvedValue(null);

    const verify = vi.spyOn(passwords, 'verify');

    await expect(service.verify(validInput)).rejects.toThrow(
      'Invalid email or password',
    );

    expect(verify).toHaveBeenCalledWith(password, dummyHash);
  });

  it.each([
    UserStatus.PENDING_VERIFICATION,
    UserStatus.SUSPENDED,
    UserStatus.DEACTIVATED,
  ])('rejects ineligible account status %s', async (status) => {
    findUnique.mockResolvedValue(createUser(status));

    await expect(service.verify(validInput)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects unverified accounts', async () => {
    findUnique.mockResolvedValue({
      ...createUser(),

      emailVerifiedAt: null,
    });

    await expect(service.verify(validInput)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects users without credentials', async () => {
    findUnique.mockResolvedValue({
      ...createUser(),

      credential: null,
    });

    await expect(service.verify(validInput)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it.each(['', 'a'.repeat(129)])(
    'rejects invalid password length',
    async (invalidPassword) => {
      await expect(
        service.verify({
          ...validInput,

          password: invalidPassword,
        }),
      ).rejects.toThrow(UnauthorizedException);

      expect(findUnique).not.toHaveBeenCalled();
    },
  );

  it('preserves password whitespace', async () => {
    findUnique.mockResolvedValue(createUser());

    await expect(
      service.verify({
        ...validInput,

        password: ` ${password} `,
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('propagates database failures', async () => {
    findUnique.mockRejectedValue(new Error('Database unavailable'));

    await expect(service.verify(validInput)).rejects.toThrow(
      'Database unavailable',
    );
  });

  it('rejects verification when hashing capacity is exhausted', async () => {
    findUnique.mockResolvedValue(createUser());

    let release!: () => void;

    const pending = concurrency.execute(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );

    try {
      await expect(service.verify(validInput)).rejects.toThrow(
        ServiceUnavailableException,
      );
    } finally {
      release();

      await pending;
    }

    expect(concurrency.getActiveOperations()).toBe(0);
  });

  it('releases hashing capacity after invalid credentials', async () => {
    findUnique.mockResolvedValue(createUser());

    await expect(
      service.verify({
        ...validInput,

        password: 'wrong-password',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(concurrency.getActiveOperations()).toBe(0);
  });
});
