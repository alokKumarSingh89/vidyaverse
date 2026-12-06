import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../database/prisma.service.js';

import type { OutboxService } from '../../outbox/services/outbox.service.js';

import type { VerificationTokenService } from './verification-token.service.js';

import { RegistrationService } from './registration.service.js';

describe('RegistrationService', () => {
  const transaction = {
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

  const tokens = {
    generate: vi.fn(),
  };

  const outbox = {
    enqueueEmailVerification: vi.fn(),
  };

  let service: RegistrationService;

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );

    transaction.user.create.mockResolvedValue({
      id: 'user-1',
    });

    transaction.verificationToken.create.mockResolvedValue({
      id: 'token-1',
    });

    tokens.generate.mockReturnValue({
      rawToken: 'raw-token',

      tokenHash: 'hashed-token',

      expiresAt: new Date(Date.now() + 30 * 60_000),
    });

    outbox.enqueueEmailVerification.mockResolvedValue(undefined);

    service = new RegistrationService(
      prisma as unknown as PrismaService,

      tokens as unknown as VerificationTokenService,

      outbox as unknown as OutboxService,
    );
  });

  it('returns an accepted response', async () => {
    await expect(
      service.register({
        email: 'learner@example.com',
      }),
    ).resolves.toMatchObject({
      status: 'ACCEPTED',
    });
  });

  it('normalizes email addresses', async () => {
    await service.register({
      email: ' LEARNER@EXAMPLE.COM ',
    });

    expect(transaction.user.create).toHaveBeenCalledWith({
      data: {
        email: 'learner@example.com',

        displayName: 'Pending learner',

        status: 'PENDING_VERIFICATION',
      },

      select: {
        id: true,
      },
    });
  });

  it('does not establish a credential or assign roles', async () => {
    await service.register({
      email: 'learner@example.com',
    });

    const data = transaction.user.create.mock.calls[0][0].data;

    expect(data).not.toHaveProperty('credential');

    expect(data).not.toHaveProperty('roles');

    expect(data).not.toHaveProperty('passwordHash');
  });

  it('stores only the verification token hash', async () => {
    await service.register({
      email: 'learner@example.com',
    });

    expect(transaction.verificationToken.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',

        tokenHash: 'hashed-token',

        expiresAt: expect.any(Date),
      },

      select: {
        id: true,
      },
    });
  });

  it('creates the outbox event in the transaction', async () => {
    await service.register({
      email: 'learner@example.com',
    });

    expect(outbox.enqueueEmailVerification).toHaveBeenCalledWith(
      transaction,

      {
        userId: 'user-1',

        verificationTokenId: 'token-1',

        rawToken: 'raw-token',
      },
    );
  });

  it('propagates transaction failures', async () => {
    outbox.enqueueEmailVerification.mockRejectedValue(
      new Error('Outbox unavailable'),
    );

    await expect(
      service.register({
        email: 'learner@example.com',
      }),
    ).rejects.toThrow('Outbox unavailable');
  });
});
