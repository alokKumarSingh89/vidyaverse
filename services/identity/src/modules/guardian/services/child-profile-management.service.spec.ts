import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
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

import { ChildProfileManagementService } from './child-profile-management.service.js';

describe('ChildProfileManagementService', () => {
  const actor = {
    userId: 'guardian-id',
    sessionId: 'session-id',
  };

  const childUserId = 'child-id';

  const createdAt = new Date('2026-01-01T00:00:00.000Z');

  const record = {
    id: 'relationship-id',
    status: GuardianChildRelationshipStatus.ACTIVE,
    child: {
      user: {
        id: childUserId,
        displayName: 'Test Child',
        status: UserStatus.PENDING_VERIFICATION,
        createdAt,
      },
    },
  };

  const summary = {
    userId: childUserId,
    displayName: 'Test Child',
    status: UserStatus.PENDING_VERIFICATION,
    relationshipId: 'relationship-id',
    relationshipStatus: GuardianChildRelationshipStatus.ACTIVE,
    createdAt,
  };

  const transaction = {
    guardianChildAuditEvent: {
      create: vi.fn(),
    },

    guardianChildRelationship: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
    },
    user: {
      updateMany: vi.fn(),
    },
  };

  const authorization = {
    authorize: vi.fn(),
    authorizeChild: vi.fn(),
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  let service: ChildProfileManagementService;

  const listInput = {
    actor,
    limit: 20,
    offset: 0,
  };

  const getInput = {
    actor,
    childUserId,
  };

  const updateInput = {
    ...getInput,
    displayName: 'Updated Child',
  };

  const expectedVisibility = {
    guardianUserId: actor.userId,
    status: GuardianChildRelationshipStatus.ACTIVE,
    endedAt: null,
    child: {
      is: {
        user: {
          is: {
            deletedAt: null,
          },
        },
      },
    },
  };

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

    authorization.authorizeChild.mockResolvedValue({
      userId: actor.userId,
    });

    transaction.guardianChildRelationship.findMany.mockResolvedValue([record]);

    transaction.guardianChildRelationship.findFirst.mockResolvedValue(record);

    transaction.guardianChildRelationship.count.mockResolvedValue(1);

    transaction.user.updateMany.mockResolvedValue({
      count: 1,
    });

    service = new ChildProfileManagementService(
      prisma as unknown as PrismaService,
      authorization as unknown as GuardianAuthorizationService,
    );
  });

  describe('list', () => {
    it('requires independent read permission', async () => {
      await service.list(listInput);

      expect(authorization.authorize).toHaveBeenCalledWith(
        transaction,
        actor,
        GUARDIAN_OPERATION.READ,
      );
    });

    it('scopes records to the authenticated guardian', async () => {
      await service.list(listInput);

      expect(
        transaction.guardianChildRelationship.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expectedVisibility,
        }),
      );
    });

    it('uses identical filters for count and records', async () => {
      await service.list(listInput);

      expect(transaction.guardianChildRelationship.count).toHaveBeenCalledWith({
        where: expectedVisibility,
      });
    });

    it('returns only the approved response fields', async () => {
      const result = await service.list(listInput);

      expect(result).toEqual({
        items: [summary],
        pagination: {
          limit: 20,
          offset: 0,
          total: 1,
          hasMore: false,
        },
      });
    });

    it('supports an empty result', async () => {
      transaction.guardianChildRelationship.findMany.mockResolvedValue([]);

      transaction.guardianChildRelationship.count.mockResolvedValue(0);

      const result = await service.list(listInput);

      expect(result.items).toEqual([]);
      expect(result.pagination.total).toBe(0);
      expect(result.pagination.hasMore).toBe(false);
    });

    it('applies pagination and stable ordering', async () => {
      await service.list({
        ...listInput,
        limit: 5,
        offset: 10,
      });

      expect(
        transaction.guardianChildRelationship.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 5,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        }),
      );
    });

    it('reports additional records', async () => {
      transaction.guardianChildRelationship.count.mockResolvedValue(10);

      const result = await service.list({
        ...listInput,
        limit: 1,
      });

      expect(result.pagination.hasMore).toBe(true);
    });

    it('does not query children after authorization failure', async () => {
      authorization.authorize.mockRejectedValue(new ForbiddenException());

      await expect(service.list(listInput)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(
        transaction.guardianChildRelationship.findMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('listDeleted', () => {
    const deletedAt = new Date('2026-01-02T00:00:00.000Z');

    const deletedRecord = {
      ...record,
      child: {
        user: {
          ...record.child.user,
          status: UserStatus.DEACTIVATED,
          deletedAt,
        },
      },
    };

    const deletedVisibility = {
      ...expectedVisibility,
      child: {
        is: {
          user: {
            is: {
              deletedAt: { not: null },
            },
          },
        },
      },
    };

    beforeEach(() => {
      transaction.guardianChildRelationship.findMany.mockResolvedValue([
        deletedRecord,
      ]);
    });

    it('requires independent deleted-list permission', async () => {
      await service.listDeleted(listInput);

      expect(authorization.authorize).toHaveBeenCalledExactlyOnceWith(
        transaction,
        actor,
        GUARDIAN_OPERATION.DELETED_LIST,
      );
    });

    it('restricts results to active owned deleted children', async () => {
      await service.listDeleted(listInput);

      expect(
        transaction.guardianChildRelationship.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: deletedVisibility,
        }),
      );
    });

    it('uses the same ownership filter for total count', async () => {
      await service.listDeleted(listInput);

      expect(
        transaction.guardianChildRelationship.count,
      ).toHaveBeenCalledExactlyOnceWith({
        where: deletedVisibility,
      });
    });

    it('returns only approved deleted profile fields', async () => {
      await expect(service.listDeleted(listInput)).resolves.toEqual({
        items: [
          {
            ...summary,
            status: UserStatus.DEACTIVATED,
            deletedAt,
          },
        ],
        pagination: {
          limit: 20,
          offset: 0,
          total: 1,
          hasMore: false,
        },
      });
    });

    it('does not expose internal deletion metadata', async () => {
      transaction.guardianChildRelationship.findMany.mockResolvedValue([
        {
          ...deletedRecord,
          child: {
            user: {
              ...deletedRecord.child.user,
              deletedByUserId: 'internal-actor',
              deletionReason: 'Sensitive internal reason',
              email: 'private@example.test',
              statusBeforeDeletion: UserStatus.PENDING_VERIFICATION,
            },
          },
        },
      ]);

      const result = await service.listDeleted(listInput);

      expect(Object.keys(result.items[0] ?? {}).sort()).toEqual([
        'createdAt',
        'deletedAt',
        'displayName',
        'relationshipId',
        'relationshipStatus',
        'status',
        'userId',
      ]);
    });

    it('uses stable deletion-time ordering and pagination', async () => {
      await service.listDeleted({
        ...listInput,
        limit: 5,
        offset: 10,
      });

      expect(
        transaction.guardianChildRelationship.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 5,
          orderBy: [{ child: { user: { deletedAt: 'desc' } } }, { id: 'desc' }],
        }),
      );
    });

    it('returns an empty result when no deleted children exist', async () => {
      transaction.guardianChildRelationship.findMany.mockResolvedValue([]);

      transaction.guardianChildRelationship.count.mockResolvedValue(0);

      await expect(service.listDeleted(listInput)).resolves.toEqual({
        items: [],
        pagination: {
          limit: 20,
          offset: 0,
          total: 0,
          hasMore: false,
        },
      });
    });

    it('reports additional pages using the filtered total', async () => {
      transaction.guardianChildRelationship.count.mockResolvedValue(3);

      const result = await service.listDeleted({
        ...listInput,
        limit: 1,
      });

      expect(result.pagination.hasMore).toBe(true);
    });

    it('does not query records without permission', async () => {
      authorization.authorize.mockRejectedValue(new ForbiddenException());

      await expect(service.listDeleted(listInput)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(
        transaction.guardianChildRelationship.findMany,
      ).not.toHaveBeenCalled();

      expect(
        transaction.guardianChildRelationship.count,
      ).not.toHaveBeenCalled();
    });

    it('preserves inactive-session authentication failures', async () => {
      authorization.authorize.mockRejectedValue(new UnauthorizedException());

      await expect(service.listDeleted(listInput)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );

      expect(
        transaction.guardianChildRelationship.findMany,
      ).not.toHaveBeenCalled();
    });

    it.each([
      null,
      undefined,
      new Date(Number.NaN),
      '2026-01-02T00:00:00.000Z',
      0,
    ])('rejects invalid deletion timestamp: %s', async (invalidTimestamp) => {
      transaction.guardianChildRelationship.findMany.mockResolvedValue([
        {
          ...record,
          child: {
            user: {
              ...record.child.user,
              deletedAt: invalidTimestamp,
            },
          },
        },
      ]);

      await expect(service.listDeleted(listInput)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });

    it('rejects inconsistent records without a deletion timestamp', async () => {
      transaction.guardianChildRelationship.findMany.mockResolvedValue([
        record,
      ]);

      await expect(service.listDeleted(listInput)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });

    it('does not expose internal database errors', async () => {
      transaction.guardianChildRelationship.findMany.mockRejectedValue(
        new Error('Internal database details'),
      );

      await expect(service.listDeleted(listInput)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });
  });

  describe('get', () => {
    it('requires ownership and read permission', async () => {
      await service.get(getInput);

      expect(authorization.authorizeChild).toHaveBeenCalledWith(
        transaction,
        actor,
        childUserId,
        GUARDIAN_OPERATION.READ,
      );
    });

    it('queries only a visible child', async () => {
      await service.get(getInput);

      expect(
        transaction.guardianChildRelationship.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            ...expectedVisibility,
            childUserId,
          },
        }),
      );
    });

    it('returns the minimal child profile', async () => {
      await expect(service.get(getInput)).resolves.toEqual(summary);
    });

    it('returns not found for unauthorized ownership', async () => {
      authorization.authorizeChild.mockRejectedValue(new NotFoundException());

      await expect(service.get(getInput)).rejects.toBeInstanceOf(
        NotFoundException,
      );

      expect(
        transaction.guardianChildRelationship.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('returns not found for an invisible child', async () => {
      transaction.guardianChildRelationship.findFirst.mockResolvedValue(null);

      await expect(service.get(getInput)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('preserves authentication failures', async () => {
      authorization.authorizeChild.mockRejectedValue(
        new UnauthorizedException(),
      );

      await expect(service.get(getInput)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });

  describe('update', () => {
    it('requires update permission independently of read', async () => {
      await service.update(updateInput);

      expect(authorization.authorizeChild).toHaveBeenCalledExactlyOnceWith(
        transaction,
        actor,
        childUserId,
        GUARDIAN_OPERATION.UPDATE,
      );

      expect(authorization.authorize).not.toHaveBeenCalled();
    });

    it('updates only the permitted display name', async () => {
      await service.update(updateInput);

      expect(transaction.user.updateMany).toHaveBeenCalledExactlyOnceWith({
        where: {
          id: childUserId,
          deletedAt: null,
          displayName: 'Test Child',
        },
        data: {
          displayName: 'Updated Child',
        },
      });
    });

    it('returns the updated child profile', async () => {
      await expect(service.update(updateInput)).resolves.toEqual({
        ...summary,
        displayName: 'Updated Child',
        changed: true,
      });
    });

    it('does not write an unchanged display name', async () => {
      await expect(
        service.update({
          ...updateInput,
          displayName: 'Test Child',
        }),
      ).resolves.toEqual({
        ...summary,
        changed: false,
      });

      expect(transaction.user.updateMany).not.toHaveBeenCalled();
    });

    it('rejects a concurrent modification', async () => {
      transaction.user.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(service.update(updateInput)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('does not update an invisible child', async () => {
      transaction.guardianChildRelationship.findFirst.mockResolvedValue(null);

      await expect(service.update(updateInput)).rejects.toBeInstanceOf(
        NotFoundException,
      );

      expect(transaction.user.updateMany).not.toHaveBeenCalled();
    });

    it('does not update another guardian child', async () => {
      authorization.authorizeChild.mockRejectedValue(new NotFoundException());

      await expect(service.update(updateInput)).rejects.toBeInstanceOf(
        NotFoundException,
      );

      expect(transaction.user.updateMany).not.toHaveBeenCalled();
    });

    it('does not update without permission', async () => {
      authorization.authorizeChild.mockRejectedValue(new ForbiddenException());

      await expect(service.update(updateInput)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(transaction.user.updateMany).not.toHaveBeenCalled();
    });

    it('does not expose internal database errors', async () => {
      transaction.user.updateMany.mockRejectedValue(
        new Error('Sensitive database error'),
      );

      await expect(service.update(updateInput)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });
  });
});
