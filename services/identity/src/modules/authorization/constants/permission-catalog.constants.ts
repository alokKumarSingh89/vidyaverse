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
    code: IDENTITY_PERMISSION.GUARDIAN_CHILDREN_CREATE,
    name: 'Create authorized child profiles',
  },
  {
    code: IDENTITY_PERMISSION.GUARDIAN_CHILDREN_UPDATE,
    name: 'Update authorized child profiles',
  },
  {
    code: IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETE,
    name: 'Delete authorized child profiles',
  },
  {
    code: IDENTITY_PERMISSION.GUARDIAN_CHILDREN_RESTORE,
    name: 'Restore authorized child profiles',
  },
  {
    code: IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETED_LIST,
    name: 'List deleted authorized child profiles',
  },
  {
    code: IDENTITY_PERMISSION.GUARDIAN_CONSENT_READ,
    name: 'Read authorized child consent history',
  },
  {
    code: IDENTITY_PERMISSION.GUARDIAN_CONSENT_DECLARE,
    name: 'Declare consent for authorized child profiles',
  },
  {
    code: IDENTITY_PERMISSION.GUARDIAN_CONSENT_WITHDRAW,
    name: 'Withdraw consent for authorized child profiles',
  },
  {
    code: IDENTITY_PERMISSION.GUARDIAN_AUDIT_READ,
    name: 'Read authorized guardian-child audit history',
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
    code: IDENTITY_PERMISSION.USER_CREATE,
    name: 'Create user account',
  },
  {
    code: IDENTITY_PERMISSION.USER_UPDATE,
    name: 'Update user account',
  },
  {
    code: IDENTITY_PERMISSION.USER_DELETE,
    name: 'Delete user account',
  },
  {
    code: IDENTITY_PERMISSION.USER_RESTORE,
    name: 'Restore user account',
  },
  {
    code: IDENTITY_PERMISSION.USER_DELETED_LIST,
    name: 'List deleted user accounts',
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
  {
    code: IDENTITY_PERMISSION.CURRICULUM_DELETE,
    name: 'Delete curriculum',
  },
  {
    code: IDENTITY_PERMISSION.EDUCATION_SYSTEM_READ,
    name: 'View education system',
  },
  {
    code: IDENTITY_PERMISSION.EDUCATION_SYSTEM_CREATE,
    name: 'Create education system',
  },
  {
    code: IDENTITY_PERMISSION.EDUCATION_SYSTEM_UPDATE,
    name: 'Edit education system',
  },
  {
    code: IDENTITY_PERMISSION.EDUCATION_SYSTEM_DELETE,
    name: 'Delete education system',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_AUTHORITY_READ,
    name: 'View academic authority',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_AUTHORITY_CREATE,
    name: 'Create academic authority',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_AUTHORITY_UPDATE,
    name: 'Edit academic authority',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_AUTHORITY_DELETE,
    name: 'Delete academic authority',
  },
  {
    code: IDENTITY_PERMISSION.EDUCATION_STAGE_READ,
    name: 'View education stage',
  },
  {
    code: IDENTITY_PERMISSION.EDUCATION_STAGE_CREATE,
    name: 'Create education stage',
  },
  {
    code: IDENTITY_PERMISSION.EDUCATION_STAGE_UPDATE,
    name: 'Edit education stage',
  },
  {
    code: IDENTITY_PERMISSION.EDUCATION_STAGE_DELETE,
    name: 'Delete education stage',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_PROGRAM_READ,
    name: 'View academic program',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_PROGRAM_CREATE,
    name: 'Create academic program',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_PROGRAM_UPDATE,
    name: 'Edit academic program',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_PROGRAM_DELETE,
    name: 'Delete academic program',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_LEVEL_READ,
    name: 'View academic level',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_LEVEL_CREATE,
    name: 'Create academic level',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_LEVEL_UPDATE,
    name: 'Edit academic level',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_LEVEL_DELETE,
    name: 'Delete academic level',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_TERM_READ,
    name: 'View academic term',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_TERM_CREATE,
    name: 'Create academic term',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_TERM_UPDATE,
    name: 'Edit academic term',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_TERM_DELETE,
    name: 'Delete academic term',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_SPECIALIZATION_READ,
    name: 'View academic specialization',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_SPECIALIZATION_CREATE,
    name: 'Create academic specialization',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_SPECIALIZATION_UPDATE,
    name: 'Edit academic specialization',
  },
  {
    code: IDENTITY_PERMISSION.ACADEMIC_SPECIALIZATION_DELETE,
    name: 'Delete academic specialization',
  },
  {
    code: IDENTITY_PERMISSION.SUBJECT_READ,
    name: 'View subject',
  },
  {
    code: IDENTITY_PERMISSION.SUBJECT_CREATE,
    name: 'Create subject',
  },
  {
    code: IDENTITY_PERMISSION.SUBJECT_UPDATE,
    name: 'Edit subject',
  },
  {
    code: IDENTITY_PERMISSION.SUBJECT_DELETE,
    name: 'Delete subject',
  },
  {
    code: IDENTITY_PERMISSION.PROGRAM_COURSE_READ,
    name: 'View program course',
  },
  {
    code: IDENTITY_PERMISSION.PROGRAM_COURSE_CREATE,
    name: 'Create program course',
  },
  {
    code: IDENTITY_PERMISSION.PROGRAM_COURSE_UPDATE,
    name: 'Edit program course',
  },
  {
    code: IDENTITY_PERMISSION.PROGRAM_COURSE_DELETE,
    name: 'Delete program course',
  },
] as const satisfies readonly PermissionDefinition[];
