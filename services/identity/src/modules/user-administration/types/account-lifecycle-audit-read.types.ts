import type {
  AccountLifecycleAction,
  UserStatus,
} from '../../../generated/prisma/enums.js';

export interface AccountLifecycleAuditItem {
  readonly id: string;
  readonly action: AccountLifecycleAction;
  readonly actorUserId: string;
  readonly actorSessionId: string;
  readonly targetUserId: string;
  readonly targetSessionId: string | null;
  readonly previousStatus: UserStatus;
  readonly resultingStatus: UserStatus;
  readonly reason: string;
  readonly changed: boolean;
  readonly revokedSessions: number;
  readonly createdAt: Date;
}

export interface AccountLifecycleAuditPage {
  readonly items: readonly AccountLifecycleAuditItem[];

  readonly pagination: {
    readonly limit: number;
    readonly offset: number;
    readonly total: number;
    readonly hasMore: boolean;
  };
}
