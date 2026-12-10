import { SUPER_ADMIN_DEFAULT_PERMISSIONS } from './super-admin-permissions.constants.js';

import { RoleCode } from '../../../generated/prisma/enums.js';

import {
  IDENTITY_PERMISSION,
  type IdentityPermission,
} from './permission.constants.js';

export interface RoleDefinition {
  readonly code: RoleCode;

  readonly name: string;

  readonly description: string;

  readonly permissions: readonly IdentityPermission[];
}

export const IDENTITY_ROLE_CATALOG = [
  {
    code: RoleCode.STUDENT,

    name: 'Student',

    description: 'Independent or guardian-managed learner',

    permissions: [
      IDENTITY_PERMISSION.PROFILE_READ_SELF,

      IDENTITY_PERMISSION.PROFILE_UPDATE_SELF,

      IDENTITY_PERMISSION.LEARNING_ACCESS,
    ],
  },

  {
    code: RoleCode.PARENT,

    name: 'Parent',

    description: 'Authorized parent or guardian',

    permissions: [
      IDENTITY_PERMISSION.PROFILE_READ_SELF,

      IDENTITY_PERMISSION.PROFILE_UPDATE_SELF,

      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ,

      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_MANAGE,

      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_CREATE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_UPDATE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_RESTORE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETED_LIST,
      IDENTITY_PERMISSION.GUARDIAN_CONSENT_READ,
      IDENTITY_PERMISSION.GUARDIAN_CONSENT_DECLARE,
      IDENTITY_PERMISSION.GUARDIAN_CONSENT_WITHDRAW,
      IDENTITY_PERMISSION.GUARDIAN_AUDIT_READ,
    ],
  },

  {
    code: RoleCode.ADMIN,

    name: 'Administrator',

    description: 'Platform administrator',

    permissions: [
      IDENTITY_PERMISSION.CURRICULUM_READ,
      IDENTITY_PERMISSION.ROLE_READ,

      IDENTITY_PERMISSION.PERMISSION_READ,
    ],
  },

  {
    code: RoleCode.CONTENT_MANAGER,

    name: 'Content Manager',

    description: 'Manages educational content',

    permissions: [],
  },

  {
    code: RoleCode.EXAM_MANAGER,

    name: 'Exam Manager',

    description: 'Manages examination operations',

    permissions: [],
  },

  {
    code: RoleCode.CONTENT_REVIEWER,

    name: 'Content Reviewer',

    description: 'Reviews educational content',

    permissions: [],
  },

  {
    code: RoleCode.SUPPORT_AGENT,

    name: 'Support Agent',

    description: 'Provides authorized platform support',

    permissions: [],
  },

  {
    code: RoleCode.SUPER_ADMIN,

    name: 'Super Administrator',

    description: 'Privileged platform administration',

    permissions: SUPER_ADMIN_DEFAULT_PERMISSIONS,
  },
] as const satisfies readonly RoleDefinition[];
