import {
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  GuardianChildRelationshipStatus,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import { GUARDIAN_OPERATION } from '../constants/guardian-permissions.constants.js';

import type { GuardianAuthorizationService } from './guardian-authorization.service.js';

import { ChildProfileCreationService } from './child-profile-creation.service.js';

describe('ChildProfileCreationService', () => {
  const actor = {
    userId: 'guardian-1',
    sessionId: 'session-1',
  };

  const input = {
    actor,
    displayName: 'Child One',
  };

  const createdAt = new Date('2026-01-01T00:00:00Z');

  const transaction = {
    guardianChildAuditEvent: {
      create: vi.fn(),
    },

    user: {
      create: vi.fn(),
    },
    childProfile: {
      create: vi.fn(),
    },
    guardianChildRelationship: {
      create: vi.fn(),
    },
  };

  const authorization = {
    authorize: vi.fn(),
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  let service: ChildProfileCreationService;

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.guardianChildAuditEvent.create.mockResolvedValue({
      id: 'audit-id',
    });

    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );

    authorization.authorize.mockResolvedValue({
      userId: actor.userId,
    });

    transaction.user.create.mockResolvedValue({
      id: 'child-1',
      displayName: input.displayName,
      status: UserStatus.PENDING_VERIFICATION,
      createdAt,
    });

    transaction.childProfile.create.mockResolvedValue({
      userId: 'child-1',
    });

    transaction.guardianChildRelationship.create.mockResolvedValue({
      id: 'relationship-1',
      status: GuardianChildRelationshipStatus.ACTIVE,
    });

    service = new ChildProfileCreationService(
      prisma as unknown as PrismaService,
      authorization as unknown as GuardianAuthorizationService,
    );
  });

  it('uses a single database transaction', async () => {
    await service.create(input);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('authorizes the guardian inside the transaction', async () => {
    await service.create(input);

    expect(authorization.authorize).toHaveBeenCalledWith(
      transaction,
      actor,
      GUARDIAN_OPERATION.CREATE,
    );
  });

  it('creates a pending child user', async () => {
    await service.create(input);

    expect(transaction.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          displayName: input.displayName,
          status: UserStatus.PENDING_VERIFICATION,
        },
      }),
    );
  });

  it('creates the child profile using the new user ID', async () => {
    await service.create(input);

    expect(transaction.childProfile.create).toHaveBeenCalledWith({
      data: {
        userId: 'child-1',
      },
    });
  });

  it('creates an active relationship for the authorized guardian', async () => {
    await service.create(input);

    expect(transaction.guardianChildRelationship.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          guardianUserId: actor.userId,
          childUserId: 'child-1',
          status: GuardianChildRelationshipStatus.ACTIVE,
        },
      }),
    );
  });

  it('returns only the intended child creation response', async () => {
    await expect(service.create(input)).resolves.toEqual({
      userId: 'child-1',
      displayName: input.displayName,
      status: UserStatus.PENDING_VERIFICATION,
      relationshipId: 'relationship-1',
      relationshipStatus: GuardianChildRelationshipStatus.ACTIVE,
      createdAt,
    });
  });

  it('rejects missing guardian permission without writing data', async () => {
    authorization.authorize.mockRejectedValue(new ForbiddenException());

    await expect(service.create(input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(transaction.user.create).not.toHaveBeenCalled();
    expect(transaction.childProfile.create).not.toHaveBeenCalled();
    expect(transaction.guardianChildRelationship.create).not.toHaveBeenCalled();
  });

  it('rejects an inactive guardian session', async () => {
    authorization.authorize.mockRejectedValue(new UnauthorizedException());

    await expect(service.create(input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(transaction.user.create).not.toHaveBeenCalled();
  });

  it('stops when user creation fails', async () => {
    transaction.user.create.mockRejectedValue(new Error('Database failure'));

    await expect(service.create(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(transaction.childProfile.create).not.toHaveBeenCalled();
  });

  it('stops when child profile creation fails', async () => {
    transaction.childProfile.create.mockRejectedValue(
      new Error('Database failure'),
    );

    await expect(service.create(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(transaction.guardianChildRelationship.create).not.toHaveBeenCalled();
  });

  it('handles relationship creation failure', async () => {
    transaction.guardianChildRelationship.create.mockRejectedValue(
      new Error('Database failure'),
    );

    await expect(service.create(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('handles transaction failure without exposing database details', async () => {
    prisma.$transaction.mockRejectedValue(
      new Error('Sensitive database error'),
    );

    await expect(service.create(input)).rejects.toThrow(
      'Child profile creation is temporarily unavailable',
    );
  });
});
