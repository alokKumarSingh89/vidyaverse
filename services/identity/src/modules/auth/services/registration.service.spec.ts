import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ServiceUnavailableException } from '@nestjs/common';

import type { PrismaService } from '../../database/prisma.service.js';

import { RegistrationAccountType } from '../dto/register.dto.js';

import type { RegisterDto } from '../dto/register.dto.js';

import type { PasswordService } from './password.service.js';

import { RegistrationService } from './registration.service.js';

describe('RegistrationService', () => {
  const transaction = {
    role: {
      findUnique: vi.fn(),
    },

    user: {
      create: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),

    user: {
      findUnique: vi.fn(),
    },
  };

  const passwordService = {
    hash: vi.fn(),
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
      id: 'student-role-id',
    });

    transaction.user.create.mockResolvedValue({
      id: 'user-id',
    });

    passwordService.hash.mockResolvedValue('generated-password-hash');

    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );

    service = new RegistrationService(
      prisma as unknown as PrismaService,

      passwordService as unknown as PasswordService,
    );
  });

  it('normalizes the email address', async () => {
    await service.register(dto);

    expect(transaction.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'learner@example.com',
        }),
      }),
    );
  });

  it('assigns the student role to adult learners', async () => {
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

  it('assigns the parent role to parents', async () => {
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

  it('stores a password hash instead of the password', async () => {
    await service.register(dto);

    expect(transaction.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          credential: {
            create: {
              passwordHash: 'generated-password-hash',
            },
          },
        }),
      }),
    );
  });

  it('hashes the password before opening the transaction', async () => {
    await service.register(dto);

    expect(passwordService.hash.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.$transaction.mock.invocationCallOrder[0],
    );
  });

  it('rejects registration when the role is missing', async () => {
    transaction.role.findUnique.mockResolvedValue(null);

    await expect(service.register(dto)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(transaction.user.create).not.toHaveBeenCalled();
  });

  it('does not return internal user information', async () => {
    const response = await service.register(dto);

    expect(response.status).toBe('ACCEPTED');

    expect(response).not.toHaveProperty('id');

    expect(response).not.toHaveProperty('email');

    expect(response).not.toHaveProperty('passwordHash');
  });
});
