import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  GuardianChildAuditAction,
  GuardianConsentAction,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import { GUARDIAN_OPERATION } from '../constants/guardian-permissions.constants.js';

import type { GuardianAuthorizationService } from './guardian-authorization.service.js';

import { GuardianConsentService } from './guardian-consent.service.js';

describe('GuardianConsentService', () => {
  const input = {
    actor: {
      userId: 'guardian-id',
      sessionId: 'session-id',
    },
    childUserId: 'child-id',
    policyVersionId: 'policy-id',
  };

  const recordedAt = new Date('2026-12-10T08:00:00.000Z');

  const declaration = {
    id: 'declaration-id',
    policyVersionId: input.policyVersionId,
    action: GuardianConsentAction.DECLARED,
    recordedAt,
  };

  const withdrawal = {
    ...declaration,
    id: 'withdrawal-id',
    action: GuardianConsentAction.WITHDRAWN,
  };

  function createRelationship(overrides: Record<string, unknown> = {}) {
    return {
      id: 'relationship-id',
      child: {
        user: {
          status: UserStatus.PENDING_VERIFICATION,
          deletedAt: null,
          email: null,
          emailVerifiedAt: null,
          credential: null,
          roles: [],
          ...overrides,
        },
      },
    };
  }

  const transaction = {
    guardianChildRelationship: {
      findFirst: vi.fn(),
    },
    consentPolicyVersion: {
      findUnique: vi.fn(),
    },
    guardianConsentRecord: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    guardianChildAuditEvent: {
      create: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const authorization = {
    authorizeChild: vi.fn(),
  };

  const service = new GuardianConsentService(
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

    transaction.guardianChildRelationship.findFirst.mockResolvedValue(
      createRelationship(),
    );

    transaction.consentPolicyVersion.findUnique.mockResolvedValue({
      id: input.policyVersionId,
    });

    transaction.guardianConsentRecord.findFirst.mockResolvedValue(null);

    transaction.guardianConsentRecord.create.mockResolvedValue(declaration);

    transaction.guardianChildAuditEvent.create.mockResolvedValue({});
  });

  it('requires the independent declaration permission', async () => {
    await service.declare(input);

    expect(authorization.authorizeChild).toHaveBeenCalledExactlyOnceWith(
      transaction,
      input.actor,
      input.childUserId,
      GUARDIAN_OPERATION.CONSENT_DECLARE,
    );
  });

  it('requires the independent withdrawal permission', async () => {
    transaction.guardianConsentRecord.findFirst.mockResolvedValue(declaration);

    transaction.guardianConsentRecord.create.mockResolvedValue(withdrawal);

    await service.withdraw(input);

    expect(authorization.authorizeChild).toHaveBeenCalledExactlyOnceWith(
      transaction,
      input.actor,
      input.childUserId,
      GUARDIAN_OPERATION.CONSENT_WITHDRAW,
    );
  });

  it('records an initial declaration', async () => {
    await expect(service.declare(input)).resolves.toEqual({
      recordId: declaration.id,
      policyVersionId: input.policyVersionId,
      action: GuardianConsentAction.DECLARED,
      recordedAt,
      changed: true,
    });

    expect(transaction.guardianConsentRecord.create).toHaveBeenCalledWith({
      data: {
        relationshipId: 'relationship-id',
        policyVersionId: input.policyVersionId,
        actorUserId: input.actor.userId,
        actorSessionId: input.actor.sessionId,
        action: GuardianConsentAction.DECLARED,
      },
      select: expect.any(Object),
    });
  });

  it('records the declaration audit event', async () => {
    await service.declare(input);

    expect(
      transaction.guardianChildAuditEvent.create,
    ).toHaveBeenCalledExactlyOnceWith({
      data: {
        relationshipId: 'relationship-id',
        actorUserId: input.actor.userId,
        actorSessionId: input.actor.sessionId,
        action: GuardianChildAuditAction.CONSENT_DECLARED,
        changed: true,
      },
    });
  });

  it('uses deterministic event sequence ordering', async () => {
    await service.declare(input);

    expect(transaction.guardianConsentRecord.findFirst).toHaveBeenCalledWith({
      where: {
        relationshipId: 'relationship-id',
        policyVersionId: input.policyVersionId,
      },
      orderBy: {
        eventSequence: 'desc',
      },
      select: expect.any(Object),
    });
  });

  it('does not duplicate an existing declaration', async () => {
    transaction.guardianConsentRecord.findFirst.mockResolvedValue(declaration);

    await expect(service.declare(input)).resolves.toMatchObject({
      recordId: declaration.id,
      changed: false,
    });

    expect(transaction.guardianConsentRecord.create).not.toHaveBeenCalled();

    expect(transaction.guardianChildAuditEvent.create).not.toHaveBeenCalled();
  });

  it('records a withdrawal after declaration', async () => {
    transaction.guardianConsentRecord.findFirst.mockResolvedValue(declaration);

    transaction.guardianConsentRecord.create.mockResolvedValue(withdrawal);

    await expect(service.withdraw(input)).resolves.toMatchObject({
      recordId: withdrawal.id,
      action: GuardianConsentAction.WITHDRAWN,
      changed: true,
    });

    expect(transaction.guardianChildAuditEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: GuardianChildAuditAction.CONSENT_WITHDRAWN,
      }),
    });
  });

  it('rejects withdrawal without previous declaration', async () => {
    await expect(service.withdraw(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(transaction.guardianConsentRecord.create).not.toHaveBeenCalled();
  });

  it('does not duplicate an existing withdrawal', async () => {
    transaction.guardianConsentRecord.findFirst.mockResolvedValue(withdrawal);

    await expect(service.withdraw(input)).resolves.toMatchObject({
      recordId: withdrawal.id,
      changed: false,
    });

    expect(transaction.guardianConsentRecord.create).not.toHaveBeenCalled();

    expect(transaction.guardianChildAuditEvent.create).not.toHaveBeenCalled();
  });

  it('allows declaration after withdrawal', async () => {
    transaction.guardianConsentRecord.findFirst.mockResolvedValue(withdrawal);

    await expect(service.declare(input)).resolves.toMatchObject({
      action: GuardianConsentAction.DECLARED,
      changed: true,
    });

    expect(transaction.guardianConsentRecord.create).toHaveBeenCalledTimes(1);
  });

  it('rejects unauthorized operations before database mutation', async () => {
    authorization.authorizeChild.mockRejectedValue(new ForbiddenException());

    await expect(service.declare(input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(
      transaction.guardianChildRelationship.findFirst,
    ).not.toHaveBeenCalled();

    expect(transaction.guardianConsentRecord.create).not.toHaveBeenCalled();
  });

  it('rejects missing or ended guardian relationships', async () => {
    transaction.guardianChildRelationship.findFirst.mockResolvedValue(null);

    await expect(service.declare(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );

    expect(transaction.guardianConsentRecord.create).not.toHaveBeenCalled();
  });

  it('rejects unknown consent policy versions', async () => {
    transaction.consentPolicyVersion.findUnique.mockResolvedValue(null);

    await expect(service.declare(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );

    expect(transaction.guardianConsentRecord.create).not.toHaveBeenCalled();
  });

  it.each([
    { deletedAt: new Date() },
    { status: UserStatus.ACTIVE },
    { status: UserStatus.SUSPENDED },
    { status: UserStatus.DEACTIVATED },
    { email: 'child@example.test' },
    { emailVerifiedAt: new Date() },
    { credential: { id: 'credential-id' } },
    { roles: [{ roleId: 'role-id' }] },
  ])('rejects ineligible child declaration: %j', async (overrides) => {
    transaction.guardianChildRelationship.findFirst.mockResolvedValue(
      createRelationship(overrides),
    );

    await expect(service.declare(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(transaction.guardianConsentRecord.create).not.toHaveBeenCalled();

    expect(transaction.guardianChildAuditEvent.create).not.toHaveBeenCalled();
  });

  it('allows withdrawal for a soft-deleted child', async () => {
    transaction.guardianChildRelationship.findFirst.mockResolvedValue(
      createRelationship({
        status: UserStatus.DEACTIVATED,
        deletedAt: new Date(),
      }),
    );

    transaction.guardianConsentRecord.findFirst.mockResolvedValue(declaration);

    transaction.guardianConsentRecord.create.mockResolvedValue(withdrawal);

    await expect(service.withdraw(input)).resolves.toMatchObject({
      action: GuardianConsentAction.WITHDRAWN,
      changed: true,
    });
  });

  it('fails when consent audit insertion fails', async () => {
    transaction.guardianChildAuditEvent.create.mockRejectedValue(
      new Error('Audit insertion failed'),
    );

    await expect(service.declare(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('fails closed when the transaction fails', async () => {
    prisma.$transaction.mockRejectedValue(new Error('Database unavailable'));

    await expect(service.declare(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
