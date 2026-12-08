import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import type { RoleCode } from '../../../generated/prisma/enums.js';

import type { RolePermissionDiff } from '../utils/role-permission-diff.util.js';

import type {
  RolePermissionInvalidationResult,
} from './role-permission-invalidation.service.js';

export interface RecordRolePermissionAuditInput {
  readonly actorUserId: string;
  readonly actorSessionId: string;
  readonly roleCode: RoleCode;
  readonly diff: RolePermissionDiff;
  readonly invalidation: RolePermissionInvalidationResult;
}

@Injectable()
export class RolePermissionAuditService {
  async record(
    transaction: Prisma.TransactionClient,
    input: RecordRolePermissionAuditInput,
  ): Promise<void> {
    await transaction.rolePermissionAuditEvent.create({
      data: {
        actorUserId: input.actorUserId,
        actorSessionId: input.actorSessionId,
        roleCode: input.roleCode,

        previousPermissions: [...input.diff.previous],
        resultingPermissions: [...input.diff.resulting],
        addedPermissions: [...input.diff.added],
        removedPermissions: [...input.diff.removed],

        affectedUsers: input.invalidation.affectedUsers,
        revokedSessions: input.invalidation.revokedSessions,
      },
    });
  }
}
