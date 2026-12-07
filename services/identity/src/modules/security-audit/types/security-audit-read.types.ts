import type {
  RoleCode,
  SecurityAuditAction,
  SecurityAuditActorType,
  SecurityAuditOutcome,
} from '../../../generated/prisma/enums.js';

export interface SecurityAuditCursor {
  readonly id: string;

  readonly createdAt: Date;
}

export interface SecurityAuditItem {
  readonly id: string;

  readonly action: SecurityAuditAction;

  readonly outcome: SecurityAuditOutcome;

  readonly actorType: SecurityAuditActorType;

  readonly actorUserId: string | null;

  readonly actorSessionId: string | null;

  readonly targetUserId: string;

  readonly roleCode: RoleCode;

  readonly createdAt: Date;
}

export interface SecurityAuditPage {
  readonly items: readonly SecurityAuditItem[];

  readonly pagination: {
    readonly limit: number;

    readonly hasMore: boolean;

    readonly nextCursor: string | null;
  };
}
