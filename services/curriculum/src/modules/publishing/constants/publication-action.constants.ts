export const PUBLICATION_ACTION = {
  SUBMIT_FOR_REVIEW: 'submit-for-review',
  APPROVE: 'approve',
  REQUEST_CHANGES: 'request-changes',
  REOPEN_DRAFT: 'reopen-draft',
  PUBLISH: 'publish',
  ARCHIVE: 'archive',
} as const;

export type PublicationAction = (typeof PUBLICATION_ACTION)[keyof typeof PUBLICATION_ACTION];
