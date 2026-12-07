import { RoleCode } from '../../../generated/prisma/enums.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

export const ADMIN_PERMISSION_ACTIVATION_POLICY = {
  transactionMaxWaitMs: 5000,
  transactionTimeoutMs: 10000,

  grants: [
    {
      roleCode: RoleCode.ADMIN,

      permissions: [
        IDENTITY_PERMISSION.ROLE_ASSIGN,
        IDENTITY_PERMISSION.ROLE_REVOKE,
      ],
    },
    {
      roleCode: RoleCode.SUPER_ADMIN,

      permissions: [
        IDENTITY_PERMISSION.ROLE_ASSIGN,
        IDENTITY_PERMISSION.ROLE_REVOKE,
        IDENTITY_PERMISSION.AUDIT_READ,
      ],
    },
  ],
} as const;

export const ADMIN_PERMISSION_ACTIVATION_ERROR = {
  ENVIRONMENT_NOT_ALLOWED:
    'Administrative permission activation is restricted to development',

  INVALID_OPERATION: 'Invalid administrative permission operation',

  UNAVAILABLE: 'Administrative permission operation failed',
} as const;
