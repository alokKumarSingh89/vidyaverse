export const ACADEMIC_LEVEL_TYPE = {
  KINDERGARTEN: 'KINDERGARTEN',
  GRADE: 'GRADE',
  YEAR: 'YEAR',
  LEVEL: 'LEVEL',
  FOUNDATION: 'FOUNDATION',
} as const;

export type AcademicLevelType = (typeof ACADEMIC_LEVEL_TYPE)[keyof typeof ACADEMIC_LEVEL_TYPE];
