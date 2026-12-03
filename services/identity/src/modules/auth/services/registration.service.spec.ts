import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ServiceUnavailableException } from '@nestjs/common';

import type { PrismaService } from '../../database/prisma.service.js';

import type { OutboxService } from '../../outbox/services/outbox.service.js';

import { RegistrationAccountType } from '../dto/register.dto.js';

import type { RegisterDto } from '../dto/register.dto.js';

import type { PasswordService } from './password.service.js';

import type { VerificationTokenService } from './verification-token.service.js';

import { RegistrationService } from './registration.service.js';

describe('RegistrationService', () => {
  const transaction = {
    role: {
      findUnique: vi.fn(),
    },

    user: {
      create: vi.fn(),
    },

    verificationToken: {
      create: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),

    user: {
      findUnique: vi.fn(),
    },
  };

  const passwords = {
    hash: vi.fn(),
  };

  const tokens = {
    generate: vi.fn(),
  };

  const outbox = {
    enqueueEmailVerification: vi.fn(),
  };

  const dto: RegisterDto = {
    displayName: 'Demo Learner',

    email: 'LEARNER@example.com',

    password: 'learning-is-a-journey',

    accountType: RegistrationAccountType.ADULT_LEARNER,

    adultConfirmed: true,
  };

  let service: RegistrationService;

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.role.findUnique.mockResolvedValue({
      id: 'role-id',
    });

    transaction.user.create.mockResolvedValue({
      id: 'user-id',
    });

    transaction.verificationToken.create.mockResolvedValue({
      id: 'verification-id',
    });

    passwords.hash.mockResolvedValue('password-hash');

    tokens.generate.mockReturnValue({
      rawToken: 'raw-token',

      tokenHash: 'token-hash',

      expiresAt: new Date(Date.now() + 1800000),
    });

    outbox.enqueueEmailVerification.mockResolvedValue(undefined);

    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );

    service = new RegistrationService(
      prisma as unknown as PrismaService,

      passwords as unknown as PasswordService,

      tokens as unknown as VerificationTokenService,

      outbox as unknown as OutboxService,
    );
  });

  it('normalizes the email', async () => {
    await service.register(dto);

    expect(transaction.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'learner@example.com',
        }),
      }),
    );
  });

  it('assigns the student role', async () => {
    await service.register(dto);

    expect(transaction.role.findUnique).toHaveBeenCalledWith({
      where: {
        code: 'STUDENT',
      },

      select: {
        id: true,
      },
    });
  });

  it('assigns the parent role', async () => {
    await service.register({
      ...dto,

      accountType: RegistrationAccountType.PARENT,
    });

    expect(transaction.role.findUnique).toHaveBeenCalledWith({
      where: {
        code: 'PARENT',
      },

      select: {
        id: true,
      },
    });
  });

  it('stores the password hash', async () => {
    await service.register(dto);

    expect(transaction.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          credential: {
            create: {
              passwordHash: 'password-hash',
            },
          },
        }),
      }),
    );
  });

  it('hashes before opening a transaction', async () => {
    await service.register(dto);

    expect(passwords.hash.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.$transaction.mock.invocationCallOrder[0],
    );
  });

  it('rejects missing roles', async () => {
    transaction.role.findUnique.mockResolvedValue(null);

    await expect(service.register(dto)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('stores only the verification token hash', async () => {
    await service.register(dto);

    expect(transaction.verificationToken.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-id',

        tokenHash: 'token-hash',

        expiresAt: expect.any(Date),
      },

      select: {
        id: true,
      },
    });
  });

  it('enqueues email in the same transaction', async () => {
    await service.register(dto);

    expect(outbox.enqueueEmailVerification).toHaveBeenCalledWith(
      transaction,

      {
        userId: 'user-id',

        verificationTokenId: 'verification-id',

        rawToken: 'raw-token',
      },
    );
  });

  it('propagates outbox creation failure', async () => {
    outbox.enqueueEmailVerification.mockRejectedValue(
      new Error('Outbox unavailable'),
    );

    await expect(service.register(dto)).rejects.toThrow('Outbox unavailable');
  });

  it('returns no sensitive information', async () => {
    const response = await service.register(dto);

    expect(response.status).toBe('ACCEPTED');

    expect(response).not.toHaveProperty('id');

    expect(response).not.toHaveProperty('email');

    expect(response).not.toHaveProperty('passwordHash');

    expect(response).not.toHaveProperty('rawToken');
  });
});
