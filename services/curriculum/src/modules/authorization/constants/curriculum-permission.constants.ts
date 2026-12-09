export const CURRICULUM_PERMISSION = {
  READ: 'curriculum.read',

  CREATE: 'curriculum.create',

  UPDATE: 'curriculum.update',

  CLONE: 'curriculum.clone',

  SUBMIT_FOR_REVIEW: 'curriculum.review.submit',

  APPROVE: 'curriculum.approve',

  REQUEST_CHANGES: 'curriculum.changes.request',

  REOPEN_DRAFT: 'curriculum.draft.reopen',

  PUBLISH: 'curriculum.publish',

  ARCHIVE: 'curriculum.archive',

  AUDIT_READ: 'curriculum.audit.read',
  DELETE: 'curriculum.delete',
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

export type CurriculumPermission =
  (typeof CURRICULUM_PERMISSION)[keyof typeof CURRICULUM_PERMISSION];
