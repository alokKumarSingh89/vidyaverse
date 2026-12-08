export const CURRICULUM_PERMISSION = {
  READ: 'curriculum:read',

  CREATE: 'curriculum:create',

  UPDATE: 'curriculum:update',

  CLONE: 'curriculum:clone',

  SUBMIT_FOR_REVIEW: 'curriculum:submit-for-review',

  APPROVE: 'curriculum:approve',

  REQUEST_CHANGES: 'curriculum:request-changes',

  REOPEN_DRAFT: 'curriculum:reopen-draft',

  PUBLISH: 'curriculum:publish',

  ARCHIVE: 'curriculum:archive',

  AUDIT_READ: 'curriculum:audit:read',
} as const;

export type CurriculumPermission =
  (typeof CURRICULUM_PERMISSION)[keyof typeof CURRICULUM_PERMISSION];
