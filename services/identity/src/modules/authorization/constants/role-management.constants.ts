import { RoleCode } from '../../../generated/prisma/enums.js';

export const ROLE_MANAGEMENT_POLICY = {
  transactionMaxWaitMs: 5_000,

  transactionTimeoutMs: 10_000,

  administrativeRoles: [RoleCode.ADMIN, RoleCode.SUPER_ADMIN],

  administratorManageableRoles: [
    RoleCode.STUDENT,
    RoleCode.PARENT,
    RoleCode.CONTENT_MANAGER,
    RoleCode.CONTENT_REVIEWER,
    RoleCode.EXAM_MANAGER,
    RoleCode.SUPPORT_AGENT,
  ],

  superAdministratorManageableRoles: [
    RoleCode.STUDENT,
    RoleCode.PARENT,
    RoleCode.CONTENT_MANAGER,
    RoleCode.CONTENT_REVIEWER,
    RoleCode.EXAM_MANAGER,
    RoleCode.SUPPORT_AGENT,
    RoleCode.ADMIN,
    RoleCode.SUPER_ADMIN,
  ],
} as const;

export const ROLE_MANAGEMENT_ERROR = {
  SELF_MODIFICATION: 'Administrators cannot modify their own roles',

  FORBIDDEN: 'Insufficient privileges',

  USER_NOT_FOUND: 'User not found',

  ROLE_NOT_FOUND: 'Role not found',

  TARGET_NOT_ELIGIBLE: 'Target account is not eligible for role assignment',

  LAST_SUPER_ADMIN: 'Cannot remove the last active super administrator',

  UNAVAILABLE: 'Role management temporarily unavailable',

  INVALID_IDENTIFIER: 'Invalid resource identifier',
} as const;
