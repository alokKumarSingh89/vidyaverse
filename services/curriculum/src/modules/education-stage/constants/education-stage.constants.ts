export const EDUCATION_STAGE = {
  PRE_PRIMARY: 'PRE_PRIMARY',
  PRIMARY: 'PRIMARY',
  MIDDLE: 'MIDDLE',
  SECONDARY: 'SECONDARY',
  SENIOR_SECONDARY: 'SENIOR_SECONDARY',
  UNDERGRADUATE: 'UNDERGRADUATE',
  POSTGRADUATE: 'POSTGRADUATE',
  VOCATIONAL: 'VOCATIONAL',
  PROFESSIONAL: 'PROFESSIONAL',
} as const;

export type EducationStageCode = (typeof EDUCATION_STAGE)[keyof typeof EDUCATION_STAGE];

export const EDUCATION_STAGE_CATALOG = [
  {
    code: EDUCATION_STAGE.PRE_PRIMARY,
    name: 'Pre-primary Education',
    sortOrder: 10,
  },
  {
    code: EDUCATION_STAGE.PRIMARY,
    name: 'Primary Education',
    sortOrder: 20,
  },
  {
    code: EDUCATION_STAGE.MIDDLE,
    name: 'Middle School Education',
    sortOrder: 30,
  },
  {
    code: EDUCATION_STAGE.SECONDARY,
    name: 'Secondary Education',
    sortOrder: 40,
  },
  {
    code: EDUCATION_STAGE.SENIOR_SECONDARY,
    name: 'Senior Secondary Education',
    sortOrder: 50,
  },
  {
    code: EDUCATION_STAGE.UNDERGRADUATE,
    name: 'Undergraduate Education',
    sortOrder: 60,
  },
  {
    code: EDUCATION_STAGE.POSTGRADUATE,
    name: 'Postgraduate Education',
    sortOrder: 70,
  },
  {
    code: EDUCATION_STAGE.VOCATIONAL,
    name: 'Vocational Education',
    sortOrder: 80,
  },
  {
    code: EDUCATION_STAGE.PROFESSIONAL,
    name: 'Professional Education',
    sortOrder: 90,
  },
] as const satisfies readonly {
  code: EducationStageCode;
  name: string;
  sortOrder: number;
}[];
