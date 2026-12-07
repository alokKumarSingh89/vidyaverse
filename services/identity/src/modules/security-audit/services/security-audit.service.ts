import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  RoleCode,
  SecurityAuditAction,
  SecurityAuditActorType,
  SecurityAuditOutcome,
} from '../../../generated/prisma/enums.js';

import type {
  RecordRoleMutationAuditInput,
  RecordSuperAdminProvisioningAuditInput,
} from '../types/security-audit.types.js';

@Injectable()
export class SecurityAuditService {
  async recordRoleMutation(
    transaction: Prisma.TransactionClient,

    input: RecordRoleMutationAuditInput,
  ): Promise<void> {
    await transaction.securityAuditEvent.create({
      data: {
        action: input.action,

        outcome: input.outcome,

        actorType: SecurityAuditActorType.USER,

        actorUserId: input.actorUserId,

        actorSessionId: input.actorSessionId,

        targetUserId: input.targetUserId,

        roleCode: input.roleCode,
      },

      select: {
        id: true,
      },
    });
  }

  async recordSuperAdminProvisioning(
    transaction: Prisma.TransactionClient,

    input: RecordSuperAdminProvisioningAuditInput,
  ): Promise<void> {
    await transaction.securityAuditEvent.create({
      data: {
        action: SecurityAuditAction.SUPER_ADMIN_PROVISIONED,

        outcome: SecurityAuditOutcome.SUCCESS,

        actorType: SecurityAuditActorType.SYSTEM,

        actorUserId: null,

        actorSessionId: null,

        targetUserId: input.targetUserId,

        roleCode: RoleCode.SUPER_ADMIN,
      },

      select: {
        id: true,
      },
    });
  }
}
