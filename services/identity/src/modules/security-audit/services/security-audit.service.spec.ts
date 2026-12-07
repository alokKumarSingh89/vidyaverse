import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  RoleCode,
  SecurityAuditAction,
  SecurityAuditActorType,
  SecurityAuditOutcome,
} from '../../../generated/prisma/enums.js';

import { SecurityAuditService } from './security-audit.service.js';

describe('SecurityAuditService', () => {
  let service: SecurityAuditService;

  const create = vi.fn();

  const transaction = {
    securityAuditEvent: {
      create,
    },
  } as unknown as Prisma.TransactionClient;

  const actorUserId = '11111111-1111-4111-8111-111111111111';

  const actorSessionId = '22222222-2222-4222-8222-222222222222';

  const targetUserId = '33333333-3333-4333-8333-333333333333';

  beforeEach(() => {
    create.mockReset();

    create.mockResolvedValue({
      id: 'audit-event-id',
    });

    service = new SecurityAuditService();
  });

  it('records successful role assignment', async () => {
    await service.recordRoleMutation(
      transaction,

      {
        action: SecurityAuditAction.ROLE_ASSIGNED,

        outcome: SecurityAuditOutcome.SUCCESS,

        actorUserId,

        actorSessionId,

        targetUserId,

        roleCode: RoleCode.CONTENT_MANAGER,
      },
    );

    expect(create).toHaveBeenCalledExactlyOnceWith({
      data: {
        action: SecurityAuditAction.ROLE_ASSIGNED,

        outcome: SecurityAuditOutcome.SUCCESS,

        actorType: SecurityAuditActorType.USER,

        actorUserId,

        actorSessionId,

        targetUserId,

        roleCode: RoleCode.CONTENT_MANAGER,
      },

      select: {
        id: true,
      },
    });
  });

  it('records successful role revocation', async () => {
    await service.recordRoleMutation(
      transaction,

      {
        action: SecurityAuditAction.ROLE_REVOKED,

        outcome: SecurityAuditOutcome.SUCCESS,

        actorUserId,

        actorSessionId,

        targetUserId,

        roleCode: RoleCode.ADMIN,
      },
    );

    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: SecurityAuditAction.ROLE_REVOKED,

        outcome: SecurityAuditOutcome.SUCCESS,

        roleCode: RoleCode.ADMIN,
      }),

      select: {
        id: true,
      },
    });
  });

  it.each([
    SecurityAuditAction.ROLE_ASSIGNED,
    SecurityAuditAction.ROLE_REVOKED,
  ])('records no-change operations for %s', async (action) => {
    await service.recordRoleMutation(
      transaction,

      {
        action,

        outcome: SecurityAuditOutcome.NO_CHANGE,

        actorUserId,

        actorSessionId,

        targetUserId,

        roleCode: RoleCode.STUDENT,
      },
    );

    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action,

        outcome: SecurityAuditOutcome.NO_CHANGE,
      }),

      select: {
        id: true,
      },
    });
  });

  it('records system super administrator provisioning', async () => {
    await service.recordSuperAdminProvisioning(
      transaction,

      {
        targetUserId,
      },
    );

    expect(create).toHaveBeenCalledExactlyOnceWith({
      data: {
        action: SecurityAuditAction.SUPER_ADMIN_PROVISIONED,

        outcome: SecurityAuditOutcome.SUCCESS,

        actorType: SecurityAuditActorType.SYSTEM,

        actorUserId: null,

        actorSessionId: null,

        targetUserId,

        roleCode: RoleCode.SUPER_ADMIN,
      },

      select: {
        id: true,
      },
    });
  });

  it('does not persist unexpected input properties', async () => {
    const input = {
      action: SecurityAuditAction.ROLE_ASSIGNED,

      outcome: SecurityAuditOutcome.SUCCESS,

      actorUserId,

      actorSessionId,

      targetUserId,

      roleCode: RoleCode.STUDENT,

      password: 'must-not-be-persisted',

      accessToken: 'must-not-be-persisted',
    } as const;

    await service.recordRoleMutation(transaction, input);

    const data = create.mock.calls[0][0].data;

    expect(data).not.toHaveProperty('password');

    expect(data).not.toHaveProperty('accessToken');

    expect(Object.keys(data).sort()).toEqual([
      'action',
      'actorSessionId',
      'actorType',
      'actorUserId',
      'outcome',
      'roleCode',
      'targetUserId',
    ]);
  });

  it('propagates audit persistence failures', async () => {
    const error = new Error('Audit database unavailable');

    create.mockRejectedValueOnce(error);

    await expect(
      service.recordRoleMutation(
        transaction,

        {
          action: SecurityAuditAction.ROLE_ASSIGNED,

          outcome: SecurityAuditOutcome.SUCCESS,

          actorUserId,

          actorSessionId,

          targetUserId,

          roleCode: RoleCode.ADMIN,
        },
      ),
    ).rejects.toBe(error);
  });

  it('propagates provisioning audit failures', async () => {
    const error = new Error('Provisioning audit unavailable');

    create.mockRejectedValueOnce(error);

    await expect(
      service.recordSuperAdminProvisioning(
        transaction,

        {
          targetUserId,
        },
      ),
    ).rejects.toBe(error);
  });
});
