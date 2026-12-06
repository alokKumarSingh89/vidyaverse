import { randomUUID } from 'node:crypto';

import { UnauthorizedException } from '@nestjs/common';

import * as argon2 from 'argon2';

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { UserStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import { CredentialVerificationService } from './credential-verification.service.js';

describe('CredentialVerificationService', () => {
  const password = 'VidyaVerse-secure-password-2026';

  const userId = randomUUID();

  const credentialId = randomUUID();

  const passwordChangedAt = new Date();

  const findUnique = vi.fn();

  let passwordHash: string;

  let dummyHash: string;

  let service: CredentialVerificationService;

  beforeAll(async () => {
    const options = {
      type: argon2.argon2id,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
      hashLength: 32,
    } satisfies argon2.HashOptions;

    passwordHash = await argon2.hash(password, options);

    dummyHash = await argon2.hash('dummy-password-not-used-by-users', options);
  });

  beforeEach(() => {
    vi.resetAllMocks();

    service = new CredentialVerificationService(
      {
        user: {
          findUnique,
        },
      } as unknown as PrismaService,

      dummyHash,
    );
  });

  function createUser(status: UserStatus = UserStatus.ACTIVE) {
    return {
      id: userId,

      status,

      emailVerifiedAt: new Date(),

      credential: {
        id: credentialId,

        passwordHash,

        passwordChangedAt,
      },
    };
  }

  it('verifies valid credentials', async () => {
    findUnique.mockResolvedValue(createUser());

    await expect(
      service.verify({
        email: 'student@example.com',

        password,
      }),
    ).resolves.toEqual({
      userId,

      credentialId,

      passwordHash,

      passwordChangedAt,
    });
  });

  it('normalizes the email address', async () => {
    findUnique.mockResolvedValue(createUser());

    await service.verify({
      email: ' STUDENT@EXAMPLE.COM ',

      password,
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
        email: 'student@example.com',

        password: 'incorrect-password',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects unknown users', async () => {
    findUnique.mockResolvedValue(null);

    await expect(
      service.verify({
        email: 'unknown@example.com',

        password,
      }),
    ).rejects.toThrow('Invalid email or password');
  });

  it.each([
    UserStatus.PENDING_VERIFICATION,

    UserStatus.SUSPENDED,

    UserStatus.DEACTIVATED,
  ])('rejects accounts with status %s', async (status) => {
    findUnique.mockResolvedValue(createUser(status));

    await expect(
      service.verify({
        email: 'student@example.com',

        password,
      }),
    ).rejects.toThrow('Invalid email or password');
  });

  it('rejects unverified accounts', async () => {
    findUnique.mockResolvedValue({
      ...createUser(),

      emailVerifiedAt: null,
    });

    await expect(
      service.verify({
        email: 'student@example.com',

        password,
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects users without credentials', async () => {
    findUnique.mockResolvedValue({
      ...createUser(),

      credential: null,
    });

    await expect(
      service.verify({
        email: 'student@example.com',

        password,
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects empty passwords before database access', async () => {
    await expect(
      service.verify({
        email: 'student@example.com',

        password: '',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(findUnique).not.toHaveBeenCalled();
  });

  it('rejects oversized passwords', async () => {
    await expect(
      service.verify({
        email: 'student@example.com',

        password: 'a'.repeat(129),
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(findUnique).not.toHaveBeenCalled();
  });

  it('does not normalize or trim passwords', async () => {
    findUnique.mockResolvedValue(createUser());

    await expect(
      service.verify({
        email: 'student@example.com',

        password: ` ${password} `,
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('propagates database infrastructure errors', async () => {
    findUnique.mockRejectedValue(new Error('Database unavailable'));

    await expect(
      service.verify({
        email: 'student@example.com',

        password,
      }),
    ).rejects.toThrow('Database unavailable');
  });
});
