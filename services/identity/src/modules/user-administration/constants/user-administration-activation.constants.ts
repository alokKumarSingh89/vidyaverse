import { RoleCode } from '../../../generated/prisma/enums.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

export const USER_ADMINISTRATION_ACTIVATION_PERMISSIONS = [
  IDENTITY_PERMISSION.USER_LIST,
  IDENTITY_PERMISSION.USER_READ,
  IDENTITY_PERMISSION.USER_SUSPEND,
  IDENTITY_PERMISSION.USER_REACTIVATE,
  IDENTITY_PERMISSION.SESSION_READ,
  IDENTITY_PERMISSION.SESSION_REVOKE,
] as const;

export const USER_ADMINISTRATION_ACTIVATION_ROLES = [
  RoleCode.ADMIN,
  RoleCode.SUPER_ADMIN,
] as const;

export type UserAdministrationActivationOperation =
  'enable' | 'disable' | 'status';

export const USER_ADMINISTRATION_ACTIVATION_ERROR = {
  ENVIRONMENT_NOT_ALLOWED:
    'User administration activation environment not allowed',

  INVALID_OPERATION: 'Invalid user administration activation operation',

  UNAVAILABLE: 'User administration activation unavailable',
} as const;
