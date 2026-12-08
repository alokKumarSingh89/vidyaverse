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
} as const;

export type CurriculumPermission =
  (typeof CURRICULUM_PERMISSION)[keyof typeof CURRICULUM_PERMISSION];
