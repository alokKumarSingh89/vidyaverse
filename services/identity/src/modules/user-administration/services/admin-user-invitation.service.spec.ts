import { ConflictException, ForbiddenException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UserStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { VerificationTokenService } from '../../auth/services/verification-token.service.js';

import type { OutboxService } from '../../outbox/services/outbox.service.js';

import type { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import { AdminUserInvitationService } from './admin-user-invitation.service.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

describe('AdminUserInvitationService', () => {
  const actor = {
    userId: '00000000-0000-4000-8000-000000000001',
    sessionId: '00000000-0000-4000-8000-000000000002',
  };

  const user = {
    id: '00000000-0000-4000-8000-000000000003',
    email: 'learner@example.test',
    displayName: 'New Learner',
    status: UserStatus.PENDING_VERIFICATION,
  };

  const input = {
    email: ' LEARNER@example.test ',
    displayName: ' New Learner ',
  };

  const generated = {
    rawToken: 'test-verification-token',
    tokenHash: 'test-verification-token-hash',
    expiresAt: new Date('2030-01-01T00:00:00Z'),
  };

  const transaction = {
    $executeRaw: vi.fn(),

    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },

    verificationToken: {
      create: vi.fn(),
    },

    accountLifecycleAuditEvent: {
      create: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),
    user: {
      findUnique: vi.fn(),
    },
  };

  const authorization = {
    authorize: vi.fn(),
  };

  const tokens = {
    generate: vi.fn(),
  };

  const outbox = {
    enqueueEmailVerification: vi.fn(),
  };

  const service = new AdminUserInvitationService(
    prisma as unknown as PrismaService,
    authorization as unknown as AdminActorAuthorizationService,
    tokens as unknown as VerificationTokenService,
    outbox as unknown as OutboxService,
  );

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );

    transaction.$executeRaw.mockResolvedValue(1);

    authorization.authorize.mockResolvedValue(['SUPER_ADMIN']);

    transaction.user.findUnique.mockResolvedValue(null);

    transaction.user.create.mockResolvedValue(user);

    transaction.verificationToken.create.mockResolvedValue({
      id: 'verification-token-id',
    });

    transaction.accountLifecycleAuditEvent.create.mockResolvedValue({
      id: 'audit-id',
    });

    tokens.generate.mockReturnValue(generated);

    outbox.enqueueEmailVerification.mockResolvedValue(undefined);
  });

  it('requires the independent create permission', async () => {
    await service.invite(actor, input);

    expect(authorization.authorize).toHaveBeenCalledWith(
      transaction,
      actor,
      IDENTITY_PERMISSION.USER_CREATE,
    );
  });

  it('creates a normalized pending user', async () => {
    await service.invite(actor, input);

    expect(transaction.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          email: 'learner@example.test',
          displayName: 'New Learner',
          status: UserStatus.PENDING_VERIFICATION,
        },
      }),
    );
  });

  it('does not create credentials or assign roles', async () => {
    await service.invite(actor, input);

    const data = transaction.user.create.mock.calls[0]?.[0]?.data;

    expect(data).toBeDefined();

    expect(data).not.toHaveProperty('credential');

    expect(data).not.toHaveProperty('roles');

    expect(data).not.toHaveProperty('emailVerifiedAt');
  });

  it('persists only the verification token hash', async () => {
    await service.invite(actor, input);

    expect(transaction.verificationToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          userId: user.id,
          tokenHash: generated.tokenHash,
          expiresAt: generated.expiresAt,
        },
      }),
    );
  });

  it('queues email verification in the same transaction', async () => {
    await service.invite(actor, input);

    expect(outbox.enqueueEmailVerification).toHaveBeenCalledWith(transaction, {
      userId: user.id,
      verificationTokenId: 'verification-token-id',
      rawToken: generated.rawToken,
    });
  });

  it('persists an invitation audit event', async () => {
    await service.invite(actor, input);

    expect(transaction.accountLifecycleAuditEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'ACCOUNT_INVITED',
          actorUserId: actor.userId,
          actorSessionId: actor.sessionId,
          targetUserId: user.id,
          changed: true,
        }),
      }),
    );
  });

  it('rejects existing email addresses', async () => {
    transaction.user.findUnique.mockResolvedValue({
      id: user.id,
    });

    await expect(service.invite(actor, input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(transaction.user.create).not.toHaveBeenCalled();
  });

  it('rejects unauthorized actors before account creation', async () => {
    authorization.authorize.mockRejectedValue(new ForbiddenException());

    await expect(service.invite(actor, input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(transaction.user.findUnique).not.toHaveBeenCalled();

    expect(transaction.user.create).not.toHaveBeenCalled();

    expect(outbox.enqueueEmailVerification).not.toHaveBeenCalled();
  });

  it('returns no verification secrets', async () => {
    const result = await service.invite(actor, input);

    expect(result).toEqual({
      userId: user.id,
      email: user.email,
      displayName: user.displayName,
      status: UserStatus.PENDING_VERIFICATION,
      invitationStatus: 'QUEUED',
    });

    expect(result).not.toHaveProperty('rawToken');

    expect(result).not.toHaveProperty('tokenHash');

    expect(result).not.toHaveProperty('password');
  });

  it('propagates outbox failure without reporting success', async () => {
    outbox.enqueueEmailVerification.mockRejectedValue(
      new Error('Outbox unavailable'),
    );

    await expect(service.invite(actor, input)).rejects.toThrow(
      'Outbox unavailable',
    );

    expect(
      transaction.accountLifecycleAuditEvent.create,
    ).not.toHaveBeenCalled();
  });

  it('propagates audit failure without reporting success', async () => {
    transaction.accountLifecycleAuditEvent.create.mockRejectedValue(
      new Error('Audit unavailable'),
    );

    await expect(service.invite(actor, input)).rejects.toThrow(
      'Audit unavailable',
    );
  });
});
