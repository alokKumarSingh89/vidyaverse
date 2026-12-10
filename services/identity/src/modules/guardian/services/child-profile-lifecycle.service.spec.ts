import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AccountDeletionSource,
  AccountLifecycleAction,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { AdminUserDeletionRepository } from '../../user-administration/repositories/admin-user-deletion.repository.js';

import type { AdminUserRestorationRepository } from '../../user-administration/repositories/admin-user-restoration.repository.js';

import { GUARDIAN_OPERATION } from '../constants/guardian-permissions.constants.js';

import type { GuardianAuthorizationService } from './guardian-authorization.service.js';

import { ChildProfileLifecycleService } from './child-profile-lifecycle.service.js';

describe('ChildProfileLifecycleService', () => {
  const input = {
    actor: {
      userId: 'guardian-1',
      sessionId: 'session-1',
    },
    childUserId: 'child-1',
    reason: 'Guardian requested child profile lifecycle change',
  };

  const deletedAt = new Date('2026-01-01T00:00:00.000Z');

  const createTarget = () => ({
    id: input.childUserId,
    status: UserStatus.PENDING_VERIFICATION,
    deletedAt: null,
    deletedByUserId: null,
    deletionSource: null,
    statusBeforeDeletion: null,
    email: null,
    emailVerifiedAt: null,
    credential: null,
    childProfile: {
      userId: input.childUserId,
    },
    roles: [],
  });

  const createDeletedTarget = () => ({
    ...createTarget(),
    status: UserStatus.DEACTIVATED,
    deletedAt,
    deletedByUserId: input.actor.userId,
    deletionSource: AccountDeletionSource.GUARDIAN,
    statusBeforeDeletion: UserStatus.PENDING_VERIFICATION,
  });

  const transaction = {
    guardianChildAuditEvent: {
      create: vi.fn(),
    },

    user: {
      findUnique: vi.fn(),
    },
    guardianChildRelationship: {
      findFirst: vi.fn(),
      count: vi.fn(),
    },
    accountLifecycleAuditEvent: {
      create: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const authorization = {
    authorizeChild: vi.fn(),
  };

  const deletion = {
    markDeleted: vi.fn(),
    revokeAuthentication: vi.fn(),
  };

  const restoration = {
    restore: vi.fn(),
  };

  let service: ChildProfileLifecycleService;

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.guardianChildAuditEvent.create.mockResolvedValue({
      id: 'audit-id',
    });

    transaction.guardianChildRelationship.findFirst.mockResolvedValue({
      id: 'relationship-id',
    });

    prisma.$transaction.mockImplementation(async (operation) =>
      operation(transaction),
    );

    authorization.authorizeChild.mockResolvedValue({
      userId: input.actor.userId,
    });

    transaction.user.findUnique.mockResolvedValue(createTarget());

    transaction.guardianChildRelationship.count.mockResolvedValue(1);

    deletion.markDeleted.mockResolvedValue(true);
    deletion.revokeAuthentication.mockResolvedValue(2);
    restoration.restore.mockResolvedValue(true);

    service = new ChildProfileLifecycleService(
      prisma as unknown as PrismaService,
      authorization as unknown as GuardianAuthorizationService,
      deletion as unknown as AdminUserDeletionRepository,
      restoration as unknown as AdminUserRestorationRepository,
    );
  });

  it('authorizes deletion using its independent permission', async () => {
    await service.delete(input);

    expect(authorization.authorizeChild).toHaveBeenCalledWith(
      transaction,
      input.actor,
      input.childUserId,
      GUARDIAN_OPERATION.DELETE,
    );
  });

  it('soft deletes a guardian-managed child', async () => {
    const result = await service.delete(input);

    expect(result).toMatchObject({
      success: true,
      userId: input.childUserId,
      status: UserStatus.DEACTIVATED,
      changed: true,
      revokedSessions: 2,
    });

    expect(deletion.markDeleted).toHaveBeenCalledWith(
      transaction,
      expect.objectContaining({
        userId: input.childUserId,
        actorUserId: input.actor.userId,
        previousStatus: UserStatus.PENDING_VERIFICATION,
        deletionSource: AccountDeletionSource.GUARDIAN,
      }),
    );
  });

  it('revokes authentication during deletion', async () => {
    await service.delete(input);

    expect(deletion.revokeAuthentication).toHaveBeenCalledWith(
      transaction,
      input.childUserId,
      expect.any(Date),
    );
  });

  it('records the deletion audit', async () => {
    await service.delete(input);

    expect(transaction.accountLifecycleAuditEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: AccountLifecycleAction.ACCOUNT_DELETED,
        actorUserId: input.actor.userId,
        actorSessionId: input.actor.sessionId,
        targetUserId: input.childUserId,
        changed: true,
        revokedSessions: 2,
      }),
    });
  });

  it('does not mutate when authorization fails', async () => {
    authorization.authorizeChild.mockRejectedValue(new ForbiddenException());

    await expect(service.delete(input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(deletion.markDeleted).not.toHaveBeenCalled();
  });

  it('rejects a missing child', async () => {
    transaction.user.findUnique.mockResolvedValue(null);

    await expect(service.delete(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects an ordinary user account', async () => {
    transaction.user.findUnique.mockResolvedValue({
      ...createTarget(),
      childProfile: null,
    });

    await expect(service.delete(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it.each([0, 2, 3])(
    'blocks deletion with %i active guardians',
    async (count) => {
      transaction.guardianChildRelationship.count.mockResolvedValue(count);

      await expect(service.delete(input)).rejects.toBeInstanceOf(
        ConflictException,
      );

      expect(deletion.markDeleted).not.toHaveBeenCalled();
    },
  );

  it.each([
    { email: 'child@example.test' },
    { emailVerifiedAt: new Date() },
    { credential: { id: 'credential-1' } },
    { roles: [{ roleId: 'role-1' }] },
    { status: UserStatus.ACTIVE },
  ])(
    'protects accounts requiring administrative review: %j',
    async (override) => {
      transaction.user.findUnique.mockResolvedValue({
        ...createTarget(),
        ...override,
      });

      await expect(service.delete(input)).rejects.toBeInstanceOf(
        ConflictException,
      );

      expect(deletion.markDeleted).not.toHaveBeenCalled();
    },
  );

  it('handles repeated deletion without revoking again', async () => {
    transaction.user.findUnique.mockResolvedValue(createDeletedTarget());

    const result = await service.delete(input);

    expect(result.changed).toBe(false);
    expect(result.revokedSessions).toBe(0);
    expect(deletion.markDeleted).not.toHaveBeenCalled();
    expect(deletion.revokeAuthentication).not.toHaveBeenCalled();
  });

  it('rejects concurrent deletion changes', async () => {
    deletion.markDeleted.mockResolvedValue(false);

    await expect(service.delete(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(deletion.revokeAuthentication).not.toHaveBeenCalled();
  });

  it('authorizes restoration independently', async () => {
    transaction.user.findUnique.mockResolvedValue(createDeletedTarget());

    await service.restore(input);

    expect(authorization.authorizeChild).toHaveBeenCalledWith(
      transaction,
      input.actor,
      input.childUserId,
      GUARDIAN_OPERATION.RESTORE,
    );
  });

  it('restores the previous pending state', async () => {
    transaction.user.findUnique.mockResolvedValue(createDeletedTarget());

    const result = await service.restore(input);

    expect(restoration.restore).toHaveBeenCalledWith(transaction, {
      userId: input.childUserId,
      deletedAt,
      status: UserStatus.PENDING_VERIFICATION,
    });

    expect(result).toMatchObject({
      success: true,
      previousStatus: UserStatus.DEACTIVATED,
      status: UserStatus.PENDING_VERIFICATION,
      deletedAt: null,
      changed: true,
    });
  });

  it('records restoration audit history', async () => {
    transaction.user.findUnique.mockResolvedValue(createDeletedTarget());

    await service.restore(input);

    expect(transaction.accountLifecycleAuditEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: AccountLifecycleAction.ACCOUNT_RESTORED,
        changed: true,
        revokedSessions: 0,
      }),
    });
  });

  it('does not restore an administratively deleted child', async () => {
    transaction.user.findUnique.mockResolvedValue({
      ...createDeletedTarget(),
      deletedByUserId: 'administrator-1',
    });

    await expect(service.restore(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(restoration.restore).not.toHaveBeenCalled();
  });

  describe('Deletion provenance protection', () => {
    it.each([AccountDeletionSource.ADMINISTRATION, null])(
      'rejects restoration with deletion source %s even for the same actor',
      async (deletionSource) => {
        transaction.user.findUnique.mockResolvedValue({
          ...createDeletedTarget(),
          deletedByUserId: input.actor.userId,
          deletionSource,
        });

        await expect(service.restore(input)).rejects.toBeInstanceOf(
          ConflictException,
        );

        expect(restoration.restore).not.toHaveBeenCalled();

        expect(
          transaction.accountLifecycleAuditEvent.create,
        ).not.toHaveBeenCalled();
      },
    );

    it.each([AccountDeletionSource.ADMINISTRATION, null])(
      'rejects repeated guardian deletion with source %s',
      async (deletionSource) => {
        transaction.user.findUnique.mockResolvedValue({
          ...createDeletedTarget(),
          deletionSource,
        });

        await expect(service.delete(input)).rejects.toBeInstanceOf(
          ConflictException,
        );

        expect(deletion.markDeleted).not.toHaveBeenCalled();

        expect(deletion.revokeAuthentication).not.toHaveBeenCalled();

        expect(
          transaction.accountLifecycleAuditEvent.create,
        ).not.toHaveBeenCalled();
      },
    );

    it('rejects repeated deletion performed by another guardian', async () => {
      transaction.user.findUnique.mockResolvedValue({
        ...createDeletedTarget(),
        deletedByUserId: 'another-guardian',
      });

      await expect(service.delete(input)).rejects.toBeInstanceOf(
        ConflictException,
      );

      expect(deletion.markDeleted).not.toHaveBeenCalled();
    });

    it('allows restoration of a guardian-originated deletion', async () => {
      transaction.user.findUnique.mockResolvedValue(createDeletedTarget());

      await expect(service.restore(input)).resolves.toMatchObject({
        success: true,
        changed: true,
        status: UserStatus.PENDING_VERIFICATION,
        deletedAt: null,
      });

      expect(restoration.restore).toHaveBeenCalledTimes(1);
    });
  });

  it('rejects unknown previous account status', async () => {
    transaction.user.findUnique.mockResolvedValue({
      ...createDeletedTarget(),
      statusBeforeDeletion: null,
    });

    await expect(service.restore(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('blocks restoration with multiple guardians', async () => {
    transaction.user.findUnique.mockResolvedValue(createDeletedTarget());

    transaction.guardianChildRelationship.count.mockResolvedValue(2);

    await expect(service.restore(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('handles repeated restoration safely', async () => {
    const result = await service.restore(input);

    expect(result.changed).toBe(false);
    expect(restoration.restore).not.toHaveBeenCalled();
  });

  it('rejects concurrent restoration changes', async () => {
    transaction.user.findUnique.mockResolvedValue(createDeletedTarget());

    restoration.restore.mockResolvedValue(false);

    await expect(service.restore(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('returns a controlled error when audit creation fails', async () => {
    transaction.accountLifecycleAuditEvent.create.mockRejectedValue(
      new Error('Database failure'),
    );

    await expect(service.delete(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('returns a controlled error when the transaction fails', async () => {
    prisma.$transaction.mockRejectedValue(new Error('Database unavailable'));

    await expect(service.delete(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
