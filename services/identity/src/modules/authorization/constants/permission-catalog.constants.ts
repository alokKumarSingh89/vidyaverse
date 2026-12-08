import {
  IDENTITY_PERMISSION,
  type IdentityPermission,
} from './permission.constants.js';

export interface PermissionDefinition {
  readonly code: IdentityPermission;

  readonly name: string;
}

export const IDENTITY_PERMISSION_CATALOG = [
  {
    code: IDENTITY_PERMISSION.PROFILE_READ_SELF,
    name: 'Read own profile',
  },
  {
    code: IDENTITY_PERMISSION.PROFILE_UPDATE_SELF,
    name: 'Update own profile',
  },
  {
    code: IDENTITY_PERMISSION.LEARNING_ACCESS,
    name: 'Access learning resources',
  },
  {
    code: IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ,
    name: 'Read authorized child profiles',
  },
  {
    code: IDENTITY_PERMISSION.GUARDIAN_CHILDREN_MANAGE,
    name: 'Manage authorized child profiles',
  },
  {
    code: IDENTITY_PERMISSION.USER_READ,
    name: 'Read user account',
  },
  {
    code: IDENTITY_PERMISSION.USER_LIST,
    name: 'List user accounts',
  },
  {
    code: IDENTITY_PERMISSION.USER_SUSPEND,
    name: 'Suspend user account',
  },
  {
    code: IDENTITY_PERMISSION.USER_REACTIVATE,
    name: 'Reactivate user account',
  },
  {
    code: IDENTITY_PERMISSION.SESSION_READ,
    name: 'Read user sessions',
  },
  {
    code: IDENTITY_PERMISSION.SESSION_REVOKE,
    name: 'Revoke user sessions',
  },
  {
    code: IDENTITY_PERMISSION.ROLE_READ,
    name: 'Read authorization roles',
  },
  {
    code: IDENTITY_PERMISSION.ROLE_ASSIGN,
    name: 'Assign authorization roles',
  },
  {
    code: IDENTITY_PERMISSION.ROLE_REVOKE,
    name: 'Revoke authorization roles',
  },
  {
    code: IDENTITY_PERMISSION.PERMISSION_READ,
    name: 'Read authorization permissions',
  },
  {
    code: IDENTITY_PERMISSION.AUDIT_READ,
    name: 'Read security audit events',
  },
  {
    code: IDENTITY_PERMISSION.CURRICULUM_READ,
    name: 'Read curriculum',
  },
  {
    code: IDENTITY_PERMISSION.CURRICULUM_CREATE,
    name: 'Create curriculum',
  },
  {
    code: IDENTITY_PERMISSION.CURRICULUM_UPDATE,
    name: 'Update curriculum',
  },
  {
    code: IDENTITY_PERMISSION.CURRICULUM_CLONE,
    name: 'Clone curriculum versions',
  },
  {
    code: IDENTITY_PERMISSION.CURRICULUM_SUBMIT_FOR_REVIEW,
    name: 'Submit curriculum for review',
  },
  {
    code: IDENTITY_PERMISSION.CURRICULUM_APPROVE,
    name: 'Approve curriculum',
  },
  {
    code: IDENTITY_PERMISSION.CURRICULUM_REQUEST_CHANGES,
    name: 'Request curriculum changes',
  },
  {
    code: IDENTITY_PERMISSION.CURRICULUM_REOPEN_DRAFT,
    name: 'Reopen curriculum draft',
  },
  {
    code: IDENTITY_PERMISSION.CURRICULUM_PUBLISH,
    name: 'Publish curriculum',
  },
  {
    code: IDENTITY_PERMISSION.CURRICULUM_ARCHIVE,
    name: 'Archive curriculum',
  },
  {
    code: IDENTITY_PERMISSION.CURRICULUM_AUDIT_READ,
    name: 'Read curriculum publication audit',
  },
] as const satisfies readonly PermissionDefinition[];
