import {
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  GuardianChildAuditAction,
  GuardianConsentAction,
} from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import { GUARDIAN_OPERATION } from '../constants/guardian-permissions.constants.js';

import type { GuardianAuthorizationService } from './guardian-authorization.service.js';

import { GuardianHistoryService } from './guardian-history.service.js';

describe('GuardianHistoryService', () => {
  const input = {
    actor: {
      userId: 'guardian-id',
      sessionId: 'session-id',
    },
    childUserId: 'child-id',
    limit: 20,
    offset: 0,
  };

  const recordedAt = new Date('2026-12-10T08:00:00.000Z');

  const consentRecord = {
    id: 'consent-id',
    policyVersionId: 'policy-id',
    action: GuardianConsentAction.DECLARED,
    recordedAt,
    policyVersion: {
      policyCode: 'test-policy',
      version: '1.0',
      documentHash: 'a'.repeat(64),
    },
  };

  const auditRecord = {
    id: 'audit-id',
    action: GuardianChildAuditAction.CHILD_CREATED,
    changed: true,
    createdAt: recordedAt,
  };

  const transaction = {
    guardianChildRelationship: {
      findFirst: vi.fn(),
    },
    guardianConsentRecord: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
    guardianChildAuditEvent: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const authorization = {
    authorizeChild: vi.fn(),
  };

  const service = new GuardianHistoryService(
    prisma as unknown as PrismaService,
    authorization as unknown as GuardianAuthorizationService,
  );

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.$transaction.mockImplementation(async (callback) =>
      callback(transaction),
    );

    authorization.authorizeChild.mockResolvedValue({
      userId: input.actor.userId,
    });

    transaction.guardianChildRelationship.findFirst.mockResolvedValue({
      id: 'relationship-id',
    });

    transaction.guardianConsentRecord.findMany.mockResolvedValue([
      consentRecord,
    ]);

    transaction.guardianConsentRecord.count.mockResolvedValue(1);

    transaction.guardianChildAuditEvent.findMany.mockResolvedValue([
      auditRecord,
    ]);

    transaction.guardianChildAuditEvent.count.mockResolvedValue(1);
  });

  it('requires the independent consent read permission', async () => {
    await service.listConsents(input);

    expect(authorization.authorizeChild).toHaveBeenCalledExactlyOnceWith(
      transaction,
      input.actor,
      input.childUserId,
      GUARDIAN_OPERATION.CONSENT_READ,
    );
  });

  it('requires the independent audit read permission', async () => {
    await service.listAuditEvents(input);

    expect(authorization.authorizeChild).toHaveBeenCalledExactlyOnceWith(
      transaction,
      input.actor,
      input.childUserId,
      GUARDIAN_OPERATION.AUDIT_READ,
    );
  });

  it('resolves the exact active guardian relationship', async () => {
    await service.listConsents(input);

    expect(
      transaction.guardianChildRelationship.findFirst,
    ).toHaveBeenCalledWith({
      where: {
        guardianUserId: input.actor.userId,
        childUserId: input.childUserId,
        status: 'ACTIVE',
        endedAt: null,
      },
      select: {
        id: true,
      },
    });
  });

  it('scopes consent queries to the relationship', async () => {
    await service.listConsents(input);

    expect(transaction.guardianConsentRecord.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          relationshipId: 'relationship-id',
        },
      }),
    );

    expect(transaction.guardianConsentRecord.count).toHaveBeenCalledWith({
      where: {
        relationshipId: 'relationship-id',
      },
    });
  });

  it('scopes audit queries to the relationship', async () => {
    await service.listAuditEvents(input);

    expect(transaction.guardianChildAuditEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          relationshipId: 'relationship-id',
        },
      }),
    );

    expect(transaction.guardianChildAuditEvent.count).toHaveBeenCalledWith({
      where: {
        relationshipId: 'relationship-id',
      },
    });
  });

  it('returns the privacy-safe consent response', async () => {
    const result = await service.listConsents(input);

    expect(result.items).toEqual([
      {
        recordId: consentRecord.id,
        policyVersionId: consentRecord.policyVersionId,
        policyCode: 'test-policy',
        policyVersion: '1.0',
        documentHash: 'a'.repeat(64),
        action: GuardianConsentAction.DECLARED,
        recordedAt,
      },
    ]);
  });

  it('returns the privacy-safe audit response', async () => {
    const result = await service.listAuditEvents(input);

    expect(result.items).toEqual([
      {
        eventId: auditRecord.id,
        action: GuardianChildAuditAction.CHILD_CREATED,
        changed: true,
        createdAt: recordedAt,
      },
    ]);
  });

  it('does not expose internal consent metadata', async () => {
    transaction.guardianConsentRecord.findMany.mockResolvedValue([
      {
        ...consentRecord,
        eventSequence: 100n,
        actorUserId: 'private-actor',
        actorSessionId: 'private-session',
        relationshipId: 'private-relationship',
      },
    ]);

    const result = await service.listConsents(input);

    expect(result.items[0]).not.toHaveProperty('eventSequence');

    expect(result.items[0]).not.toHaveProperty('actorUserId');

    expect(result.items[0]).not.toHaveProperty('actorSessionId');

    expect(result.items[0]).not.toHaveProperty('relationshipId');
  });

  it('does not expose internal audit metadata', async () => {
    transaction.guardianChildAuditEvent.findMany.mockResolvedValue([
      {
        ...auditRecord,
        actorUserId: 'private-actor',
        actorSessionId: 'private-session',
        relationshipId: 'private-relationship',
      },
    ]);

    const result = await service.listAuditEvents(input);

    expect(result.items[0]).not.toHaveProperty('actorUserId');

    expect(result.items[0]).not.toHaveProperty('actorSessionId');

    expect(result.items[0]).not.toHaveProperty('relationshipId');
  });

  it('uses consent event sequence ordering', async () => {
    await service.listConsents(input);

    expect(transaction.guardianConsentRecord.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: {
          eventSequence: 'desc',
        },
      }),
    );
  });

  it('uses stable audit ordering', async () => {
    await service.listAuditEvents(input);

    expect(transaction.guardianChildAuditEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('returns correct pagination metadata', async () => {
    transaction.guardianConsentRecord.count.mockResolvedValue(10);

    const result = await service.listConsents({
      ...input,
      limit: 1,
      offset: 2,
    });

    expect(result.pagination).toEqual({
      limit: 1,
      offset: 2,
      total: 10,
      hasMore: true,
    });

    expect(transaction.guardianConsentRecord.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 2,
        take: 1,
      }),
    );
  });

  it('returns empty history safely', async () => {
    transaction.guardianConsentRecord.findMany.mockResolvedValue([]);

    transaction.guardianConsentRecord.count.mockResolvedValue(0);

    await expect(service.listConsents(input)).resolves.toEqual({
      items: [],
      pagination: {
        limit: 20,
        offset: 0,
        total: 0,
        hasMore: false,
      },
    });
  });

  it('returns no further pages at the end of history', async () => {
    const result = await service.listAuditEvents(input);

    expect(result.pagination.hasMore).toBe(false);
  });

  describe.each(['listConsents', 'listAuditEvents'] as const)(
    '%s security',
    (method) => {
      it.each([
        new ForbiddenException(),
        new UnauthorizedException(),
        new NotFoundException(),
      ])('preserves authorization errors: %s', async (error) => {
        authorization.authorizeChild.mockRejectedValue(error);

        await expect(service[method](input)).rejects.toBe(error);

        expect(
          transaction.guardianChildRelationship.findFirst,
        ).not.toHaveBeenCalled();

        expect(
          transaction.guardianConsentRecord.findMany,
        ).not.toHaveBeenCalled();

        expect(
          transaction.guardianChildAuditEvent.findMany,
        ).not.toHaveBeenCalled();
      });

      it('rejects missing or ended relationships', async () => {
        transaction.guardianChildRelationship.findFirst.mockResolvedValue(null);

        await expect(service[method](input)).rejects.toBeInstanceOf(
          NotFoundException,
        );

        expect(
          transaction.guardianConsentRecord.findMany,
        ).not.toHaveBeenCalled();

        expect(
          transaction.guardianChildAuditEvent.findMany,
        ).not.toHaveBeenCalled();
      });

      it('fails closed on database failure', async () => {
        prisma.$transaction.mockRejectedValue(
          new Error('Database unavailable'),
        );

        await expect(service[method](input)).rejects.toBeInstanceOf(
          ServiceUnavailableException,
        );
      });
    },
  );
});
