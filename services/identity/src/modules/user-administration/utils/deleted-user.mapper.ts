import type { DeletedUserRecord } from '../constants/deleted-user-selection.constants.js';

import type { DeletedUserSummary } from '../types/deleted-user.types.js';

import { mapAdminUserSummary } from './admin-user.mapper.js';

export function mapDeletedUser(record: DeletedUserRecord): DeletedUserSummary {
  if (record.deletedAt === null) {
    throw new Error('Deleted user record is missing deletion metadata');
  }

  return {
    ...mapAdminUserSummary(record),

    deletedAt: record.deletedAt,

    deletedByUserId: record.deletedByUserId,

    deletionReason: record.deletionReason,

    statusBeforeDeletion: record.statusBeforeDeletion,
  };
}
