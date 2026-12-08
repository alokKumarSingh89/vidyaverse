export const ACADEMIC_TERM_TYPE = {
  ANNUAL: 'ANNUAL',
  SEMESTER: 'SEMESTER',
  TRIMESTER: 'TRIMESTER',
  QUARTER: 'QUARTER',
  MODULE: 'MODULE',
  FLEXIBLE: 'FLEXIBLE',
} as const;

export type AcademicTermType = (typeof ACADEMIC_TERM_TYPE)[keyof typeof ACADEMIC_TERM_TYPE];
