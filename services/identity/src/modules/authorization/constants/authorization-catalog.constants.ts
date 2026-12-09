import { IDENTITY_PERMISSION_CATALOG } from './permission-catalog.constants.js';

import { SUPER_ADMIN_DEFAULT_PERMISSIONS } from './super-admin-permissions.constants.js';

import { IDENTITY_ROLE, type IdentityRole } from './role.constants.js';

import {
  IDENTITY_PERMISSION,
  type IdentityPermission,
} from './permission.constants.js';

export interface PermissionDefinition {
  readonly code: IdentityPermission;

  readonly name: string;
}

export interface RoleDefinition {
  readonly code: IdentityRole;

  readonly name: string;

  readonly description: string;

  readonly permissions: readonly IdentityPermission[];
}

const P = IDENTITY_PERMISSION;

const R = IDENTITY_ROLE;

export const PERMISSION_CATALOG = IDENTITY_PERMISSION_CATALOG;

export const ROLE_CATALOG = [
  {
    code: R.STUDENT,

    name: 'Student',

    description: 'Independent or guardian-managed learner',

    permissions: [
      P.PROFILE_READ_SELF,

      P.PROFILE_UPDATE_SELF,

      P.LEARNING_ACCESS,
    ],
  },

  {
    code: R.PARENT,

    name: 'Parent',

    description: 'Authorized parent or guardian',

    permissions: [
      P.PROFILE_READ_SELF,

      P.PROFILE_UPDATE_SELF,

      P.GUARDIAN_CHILDREN_READ,

      P.GUARDIAN_CHILDREN_MANAGE,
    ],
  },

  {
    code: R.ADMIN,

    name: 'Administrator',

    description: 'Platform administrator',

    permissions: [
      P.CURRICULUM_READ,
      P.PROFILE_READ_SELF,

      P.PROFILE_UPDATE_SELF,

      P.USER_READ,

      P.USER_LIST,

      P.SESSION_READ,

      P.ROLE_READ,

      P.PERMISSION_READ,
    ],
  },

  {
    code: R.CONTENT_MANAGER,

    name: 'Content Manager',

    description: 'Manages educational content',

    permissions: [P.PROFILE_READ_SELF, P.PROFILE_UPDATE_SELF],
  },

  {
    code: R.EXAM_MANAGER,

    name: 'Exam Manager',

    description: 'Manages examination operations',

    permissions: [P.PROFILE_READ_SELF, P.PROFILE_UPDATE_SELF],
  },

  {
    code: R.CONTENT_REVIEWER,

    name: 'Content Reviewer',

    description: 'Reviews educational content',

    permissions: [P.PROFILE_READ_SELF, P.PROFILE_UPDATE_SELF],
  },

  {
    code: R.SUPPORT_AGENT,

    name: 'Support Agent',

    description: 'Provides authorized platform support',

    permissions: [P.PROFILE_READ_SELF, P.PROFILE_UPDATE_SELF],
  },

  {
    code: R.SUPER_ADMIN,

    name: 'Super Administrator',

    description: 'Privileged platform administration',

    permissions: SUPER_ADMIN_DEFAULT_PERMISSIONS,
  },
] as const satisfies readonly RoleDefinition[];
