import type {
  AdminUserDetailsRecord,
  AdminUserSummaryRecord,
} from '../constants/admin-user-selection.constants.js';

import type {
  AdminUserDetails,
  AdminUserSummary,
} from '../types/user-administration.types.js';

export function mapAdminUserSummary(
  record: AdminUserSummaryRecord,
): AdminUserSummary {
  return {
    id: record.id,

    email: record.email,

    displayName: record.displayName,

    status: record.status,

    emailVerifiedAt: record.emailVerifiedAt,

    createdAt: record.createdAt,

    updatedAt: record.updatedAt,

    roles: record.roles
      .map(({ role }) => ({
        code: role.code,

        name: role.name,
      }))
      .sort((first, second) => first.code.localeCompare(second.code)),
  };
}

export function mapAdminUserDetails(
  record: AdminUserDetailsRecord,
): AdminUserDetails {
  return {
    ...mapAdminUserSummary(record),

    hasCredential: record.credential !== null,
  };
}
