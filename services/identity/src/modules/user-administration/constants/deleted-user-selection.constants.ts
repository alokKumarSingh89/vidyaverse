import type { Prisma } from '../../../generated/prisma/client.js';

import { ADMIN_USER_SUMMARY_SELECT } from './admin-user-selection.constants.js';

export const DELETED_USER_SELECT = {
  ...ADMIN_USER_SUMMARY_SELECT,

  deletedAt: true,

  deletedByUserId: true,

  deletionReason: true,

  statusBeforeDeletion: true,
} as const satisfies Prisma.UserSelect;

export type DeletedUserRecord = Prisma.UserGetPayload<{
  select: typeof DELETED_USER_SELECT;
}>;
