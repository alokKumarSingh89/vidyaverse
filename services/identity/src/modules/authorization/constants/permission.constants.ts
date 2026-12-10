export const IDENTITY_PERMISSION = {
  PROFILE_READ_SELF: 'profile.read.self',

  PROFILE_UPDATE_SELF: 'profile.update.self',

  LEARNING_ACCESS: 'learning.access',

  GUARDIAN_CHILDREN_READ: 'guardian.children.read',

  GUARDIAN_CHILDREN_MANAGE: 'guardian.children.manage',

  GUARDIAN_CHILDREN_CREATE: 'guardian.children.create',

  GUARDIAN_CHILDREN_UPDATE: 'guardian.children.update',

  GUARDIAN_CHILDREN_DELETE: 'guardian.children.delete',

  GUARDIAN_CHILDREN_RESTORE: 'guardian.children.restore',

  GUARDIAN_CHILDREN_DELETED_LIST: 'guardian.children.deleted.list',
  GUARDIAN_CONSENT_READ: 'guardian.consent.read',
  GUARDIAN_CONSENT_DECLARE: 'guardian.consent.declare',
  GUARDIAN_CONSENT_WITHDRAW: 'guardian.consent.withdraw',
  GUARDIAN_AUDIT_READ: 'guardian.audit.read',

  USER_READ: 'identity.user.read',

  USER_LIST: 'identity.user.list',

  USER_CREATE: 'identity.user.create',

  USER_UPDATE: 'identity.user.update',

  USER_DELETE: 'identity.user.delete',

  USER_RESTORE: 'identity.user.restore',

  USER_DELETED_LIST: 'identity.user.deleted.list',

  USER_SUSPEND: 'identity.user.suspend',

  USER_REACTIVATE: 'identity.user.reactivate',

  SESSION_READ: 'identity.session.read',

  SESSION_REVOKE: 'identity.session.revoke',

  ROLE_READ: 'identity.role.read',

  ROLE_ASSIGN: 'identity.role.assign',

  ROLE_REVOKE: 'identity.role.revoke',

  PERMISSION_READ: 'identity.permission.read',

  AUDIT_READ: 'identity.audit.read',

  CURRICULUM_READ: 'curriculum.read',
  CURRICULUM_CREATE: 'curriculum.create',
  CURRICULUM_UPDATE: 'curriculum.update',
  CURRICULUM_CLONE: 'curriculum.clone',
  CURRICULUM_SUBMIT_FOR_REVIEW: 'curriculum.review.submit',
  CURRICULUM_APPROVE: 'curriculum.approve',
  CURRICULUM_REQUEST_CHANGES: 'curriculum.changes.request',
  CURRICULUM_REOPEN_DRAFT: 'curriculum.draft.reopen',
  CURRICULUM_PUBLISH: 'curriculum.publish',
  CURRICULUM_ARCHIVE: 'curriculum.archive',
  CURRICULUM_AUDIT_READ: 'curriculum.audit.read',
  CURRICULUM_DELETE: 'curriculum.delete',
  EDUCATION_SYSTEM_READ: 'curriculum.education-system.read',
  EDUCATION_SYSTEM_CREATE: 'curriculum.education-system.create',
  EDUCATION_SYSTEM_UPDATE: 'curriculum.education-system.update',
  EDUCATION_SYSTEM_DELETE: 'curriculum.education-system.delete',
  ACADEMIC_AUTHORITY_READ: 'curriculum.academic-authority.read',
  ACADEMIC_AUTHORITY_CREATE: 'curriculum.academic-authority.create',
  ACADEMIC_AUTHORITY_UPDATE: 'curriculum.academic-authority.update',
  ACADEMIC_AUTHORITY_DELETE: 'curriculum.academic-authority.delete',
  EDUCATION_STAGE_READ: 'curriculum.education-stage.read',
  EDUCATION_STAGE_CREATE: 'curriculum.education-stage.create',
  EDUCATION_STAGE_UPDATE: 'curriculum.education-stage.update',
  EDUCATION_STAGE_DELETE: 'curriculum.education-stage.delete',
  ACADEMIC_PROGRAM_READ: 'curriculum.academic-program.read',
  ACADEMIC_PROGRAM_CREATE: 'curriculum.academic-program.create',
  ACADEMIC_PROGRAM_UPDATE: 'curriculum.academic-program.update',
  ACADEMIC_PROGRAM_DELETE: 'curriculum.academic-program.delete',
  ACADEMIC_LEVEL_READ: 'curriculum.academic-level.read',
  ACADEMIC_LEVEL_CREATE: 'curriculum.academic-level.create',
  ACADEMIC_LEVEL_UPDATE: 'curriculum.academic-level.update',
  ACADEMIC_LEVEL_DELETE: 'curriculum.academic-level.delete',
  ACADEMIC_TERM_READ: 'curriculum.academic-term.read',
  ACADEMIC_TERM_CREATE: 'curriculum.academic-term.create',
  ACADEMIC_TERM_UPDATE: 'curriculum.academic-term.update',
  ACADEMIC_TERM_DELETE: 'curriculum.academic-term.delete',
  ACADEMIC_SPECIALIZATION_READ: 'curriculum.academic-specialization.read',
  ACADEMIC_SPECIALIZATION_CREATE: 'curriculum.academic-specialization.create',
  ACADEMIC_SPECIALIZATION_UPDATE: 'curriculum.academic-specialization.update',
  ACADEMIC_SPECIALIZATION_DELETE: 'curriculum.academic-specialization.delete',
  SUBJECT_READ: 'curriculum.subject.read',
  SUBJECT_CREATE: 'curriculum.subject.create',
  SUBJECT_UPDATE: 'curriculum.subject.update',
  SUBJECT_DELETE: 'curriculum.subject.delete',
  PROGRAM_COURSE_READ: 'curriculum.program-course.read',
  PROGRAM_COURSE_CREATE: 'curriculum.program-course.create',
  PROGRAM_COURSE_UPDATE: 'curriculum.program-course.update',
  PROGRAM_COURSE_DELETE: 'curriculum.program-course.delete',
} as const;

export type IdentityPermission =
  (typeof IDENTITY_PERMISSION)[keyof typeof IDENTITY_PERMISSION];
