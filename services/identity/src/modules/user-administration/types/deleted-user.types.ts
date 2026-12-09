import type { UserStatus } from '../../../generated/prisma/enums.js';

import type {
  AdminUserSummary,
  AdminUserPagination,
} from './user-administration.types.js';

export interface DeletedUserSummary extends AdminUserSummary {
  readonly deletedAt: Date;

  readonly deletedByUserId: string | null;

  readonly deletionReason: string | null;

  readonly statusBeforeDeletion: UserStatus | null;
}

export interface DeletedUserListResult {
  readonly items: readonly DeletedUserSummary[];

  readonly pagination: AdminUserPagination;
}
