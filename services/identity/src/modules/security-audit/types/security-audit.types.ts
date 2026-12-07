import type {
  RoleCode,
  SecurityAuditAction,
  SecurityAuditOutcome,
} from '../../../generated/prisma/enums.js';

export interface RecordRoleMutationAuditInput {
  readonly action:
    | typeof SecurityAuditAction.ROLE_ASSIGNED
    | typeof SecurityAuditAction.ROLE_REVOKED;

  readonly outcome: SecurityAuditOutcome;

  readonly actorUserId: string;

  readonly actorSessionId: string;

  readonly targetUserId: string;

  readonly roleCode: RoleCode;
}

export interface RecordSuperAdminProvisioningAuditInput {
  readonly targetUserId: string;
}
