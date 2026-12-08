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

export const PERMISSION_CATALOG = [
  {
    code: P.PROFILE_READ_SELF,

    name: 'Read own profile',
  },

  {
    code: P.PROFILE_UPDATE_SELF,

    name: 'Update own profile',
  },

  {
    code: P.LEARNING_ACCESS,

    name: 'Access learning resources',
  },

  {
    code: P.GUARDIAN_CHILDREN_READ,

    name: 'Read authorized child profiles',
  },

  {
    code: P.GUARDIAN_CHILDREN_MANAGE,

    name: 'Manage authorized child profiles',
  },

  {
    code: P.USER_READ,

    name: 'Read user account',
  },

  {
    code: P.USER_LIST,

    name: 'List user accounts',
  },

  {
    code: P.USER_SUSPEND,

    name: 'Suspend user account',
  },

  {
    code: P.USER_REACTIVATE,

    name: 'Reactivate user account',
  },

  {
    code: P.SESSION_READ,

    name: 'Read user sessions',
  },

  {
    code: P.SESSION_REVOKE,

    name: 'Revoke user sessions',
  },

  {
    code: P.ROLE_READ,

    name: 'Read role catalog',
  },

  {
    code: P.ROLE_ASSIGN,

    name: 'Assign user roles',
  },

  {
    code: P.ROLE_REVOKE,

    name: 'Revoke user roles',
  },

  {
    code: P.PERMISSION_READ,

    name: 'Read permission catalog',
  },

  {
    code: P.AUDIT_READ,

    name: 'Read security audit events',
  },
  {
    code: P.CURRICULUM_READ,
    name: 'Read curriculum',
  },
  {
    code: P.CURRICULUM_CREATE,
    name: 'Create curriculum',
  },
  {
    code: P.CURRICULUM_UPDATE,
    name: 'Update curriculum',
  },
  {
    code: P.CURRICULUM_CLONE,
    name: 'Clone curriculum versions',
  },
  {
    code: P.CURRICULUM_SUBMIT_FOR_REVIEW,
    name: 'Submit curriculum for review',
  },
  {
    code: P.CURRICULUM_APPROVE,
    name: 'Approve curriculum',
  },
  {
    code: P.CURRICULUM_REQUEST_CHANGES,
    name: 'Request curriculum changes',
  },
  {
    code: P.CURRICULUM_REOPEN_DRAFT,
    name: 'Reopen curriculum draft',
  },
  {
    code: P.CURRICULUM_PUBLISH,
    name: 'Publish curriculum',
  },
  {
    code: P.CURRICULUM_ARCHIVE,
    name: 'Archive curriculum',
  },
  {
    code: P.CURRICULUM_AUDIT_READ,
    name: 'Read curriculum publication audit',
  },
] as const satisfies readonly PermissionDefinition[];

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

    permissions: [
      P.CURRICULUM_READ,
      P.PROFILE_READ_SELF,

      P.PROFILE_UPDATE_SELF,

      P.USER_READ,

      P.USER_LIST,

      P.USER_SUSPEND,

      P.USER_REACTIVATE,

      P.SESSION_READ,

      P.SESSION_REVOKE,

      P.ROLE_READ,

      P.ROLE_ASSIGN,

      P.ROLE_REVOKE,

      P.PERMISSION_READ,

      P.AUDIT_READ,
    ],
  },
] as const satisfies readonly RoleDefinition[];
