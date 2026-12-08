import {
  AcademicProgramType,
  AcademicLevelType,
  AcademicTermType,
} from '../../src/generated/prisma/enums.js';

export interface AcademicLevelSeed {
  readonly code: string;
  readonly name: string;
  readonly hindiName: string;
  readonly type: AcademicLevelType;
  readonly sortOrder: number;
}

export interface AcademicProgramSeed {
  readonly code: string;
  readonly name: string;
  readonly hindiName: string;
  readonly authorityCode: string;
  readonly stageCode: string;
  readonly type: AcademicProgramType;
  readonly durationMonths: number;
  readonly termType: AcademicTermType;
  readonly termsPerLevel: number;
  readonly levels: readonly AcademicLevelSeed[];
}

function schoolLevels(start: number, end: number): AcademicLevelSeed[] {
  return Array.from({ length: end - start + 1 }, (_, index) => {
    const grade = start + index;

    return {
      code: `CLASS_${grade}`,
      name: `Class ${grade}`,
      hindiName: `कक्षा ${grade}`,
      type: AcademicLevelType.GRADE,
      sortOrder: index + 1,
    };
  });
}

function degreeLevels(years: number): AcademicLevelSeed[] {
  return Array.from({ length: years }, (_, index) => ({
    code: `YEAR_${index + 1}`,
    name: `Year ${index + 1}`,
    hindiName: `वर्ष ${index + 1}`,
    type: AcademicLevelType.YEAR,
    sortOrder: index + 1,
  }));
}

export const ACADEMIC_PROGRAM_CATALOG: readonly AcademicProgramSeed[] = [
  {
    code: 'EARLY_CHILDHOOD',
    name: 'Early Childhood Education',
    hindiName: 'प्रारंभिक बाल शिक्षा',
    authorityCode: 'VIDYAVERSE',
    stageCode: 'PRE_PRIMARY',
    type: AcademicProgramType.EARLY_CHILDHOOD,
    durationMonths: 24,
    termType: AcademicTermType.ANNUAL,
    termsPerLevel: 1,
    levels: [
      {
        code: 'LKG',
        name: 'Lower Kindergarten',
        hindiName: 'एलकेजी',
        type: AcademicLevelType.KINDERGARTEN,
        sortOrder: 1,
      },
      {
        code: 'UKG',
        name: 'Upper Kindergarten',
        hindiName: 'यूकेजी',
        type: AcademicLevelType.KINDERGARTEN,
        sortOrder: 2,
      },
    ],
  },
  {
    code: 'PRIMARY_SCHOOL',
    name: 'Primary School',
    hindiName: 'प्राथमिक शिक्षा',
    authorityCode: 'CBSE',
    stageCode: 'PRIMARY',
    type: AcademicProgramType.SCHOOL,
    durationMonths: 60,
    termType: AcademicTermType.ANNUAL,
    termsPerLevel: 1,
    levels: schoolLevels(1, 5),
  },
  {
    code: 'MIDDLE_SCHOOL',
    name: 'Middle School',
    hindiName: 'मध्य विद्यालय',
    authorityCode: 'CBSE',
    stageCode: 'MIDDLE',
    type: AcademicProgramType.SCHOOL,
    durationMonths: 36,
    termType: AcademicTermType.ANNUAL,
    termsPerLevel: 1,
    levels: schoolLevels(6, 8),
  },
  {
    code: 'SECONDARY_SCHOOL',
    name: 'Secondary School',
    hindiName: 'माध्यमिक शिक्षा',
    authorityCode: 'CBSE',
    stageCode: 'SECONDARY',
    type: AcademicProgramType.SCHOOL,
    durationMonths: 24,
    termType: AcademicTermType.ANNUAL,
    termsPerLevel: 1,
    levels: schoolLevels(9, 10),
  },
  {
    code: 'SENIOR_SECONDARY_SCHOOL',
    name: 'Senior Secondary School',
    hindiName: 'उच्च माध्यमिक शिक्षा',
    authorityCode: 'CBSE',
    stageCode: 'SENIOR_SECONDARY',
    type: AcademicProgramType.SCHOOL,
    durationMonths: 24,
    termType: AcademicTermType.ANNUAL,
    termsPerLevel: 1,
    levels: schoolLevels(11, 12),
  },
  {
    code: 'BTECH',
    name: 'Bachelor of Technology',
    hindiName: 'प्रौद्योगिकी स्नातक',
    authorityCode: 'VIDYAVERSE',
    stageCode: 'UNDERGRADUATE',
    type: AcademicProgramType.BACHELOR,
    durationMonths: 48,
    termType: AcademicTermType.SEMESTER,
    termsPerLevel: 2,
    levels: degreeLevels(4),
  },
  {
    code: 'BSC',
    name: 'Bachelor of Science',
    hindiName: 'विज्ञान स्नातक',
    authorityCode: 'VIDYAVERSE',
    stageCode: 'UNDERGRADUATE',
    type: AcademicProgramType.BACHELOR,
    durationMonths: 36,
    termType: AcademicTermType.SEMESTER,
    termsPerLevel: 2,
    levels: degreeLevels(3),
  },
  {
    code: 'MSC',
    name: 'Master of Science',
    hindiName: 'विज्ञान स्नातकोत्तर',
    authorityCode: 'VIDYAVERSE',
    stageCode: 'POSTGRADUATE',
    type: AcademicProgramType.MASTER,
    durationMonths: 24,
    termType: AcademicTermType.SEMESTER,
    termsPerLevel: 2,
    levels: degreeLevels(2),
  },
  {
    code: 'MTECH',
    name: 'Master of Technology',
    hindiName: 'प्रौद्योगिकी स्नातकोत्तर',
    authorityCode: 'VIDYAVERSE',
    stageCode: 'POSTGRADUATE',
    type: AcademicProgramType.MASTER,
    durationMonths: 24,
    termType: AcademicTermType.SEMESTER,
    termsPerLevel: 2,
    levels: degreeLevels(2),
  },
  {
    code: 'MBA',
    name: 'Master of Business Administration',
    hindiName: 'व्यवसाय प्रशासन स्नातकोत्तर',
    authorityCode: 'VIDYAVERSE',
    stageCode: 'POSTGRADUATE',
    type: AcademicProgramType.MASTER,
    durationMonths: 24,
    termType: AcademicTermType.SEMESTER,
    termsPerLevel: 2,
    levels: degreeLevels(2),
  },
];
