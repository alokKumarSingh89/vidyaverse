import { CourseRequirementType } from '../../src/generated/prisma/enums.js';

export interface ProgramCourseSeed {
  readonly authorityCode: string;
  readonly programCode: string;
  readonly levelCode: string;
  readonly termCode: string;
  readonly subjectCode: string;
  readonly requirementType: CourseRequirementType;
  readonly credits?: number;
}

export const PROGRAM_COURSE_CATALOG: readonly ProgramCourseSeed[] = [
  {
    authorityCode: 'VIDYAVERSE',
    programCode: 'EARLY_CHILDHOOD',
    levelCode: 'LKG',
    termCode: 'ANNUAL',
    subjectCode: 'EARLY_NUMERACY',
    requirementType: CourseRequirementType.CORE,
  },
  {
    authorityCode: 'VIDYAVERSE',
    programCode: 'EARLY_CHILDHOOD',
    levelCode: 'LKG',
    termCode: 'ANNUAL',
    subjectCode: 'SHAPES_AND_COLORS',
    requirementType: CourseRequirementType.CORE,
  },
  ...[6, 7, 8].map((grade) => ({
    authorityCode: 'CBSE',
    programCode: 'MIDDLE_SCHOOL',
    levelCode: `CLASS_${grade}`,
    termCode: 'ANNUAL',
    subjectCode: 'MATHEMATICS',
    requirementType: CourseRequirementType.CORE,
  })),
  {
    authorityCode: 'CBSE',
    programCode: 'SECONDARY_SCHOOL',
    levelCode: 'CLASS_9',
    termCode: 'ANNUAL',
    subjectCode: 'SCIENCE',
    requirementType: CourseRequirementType.CORE,
  },
  {
    authorityCode: 'VIDYAVERSE',
    programCode: 'BTECH',
    levelCode: 'YEAR_1',
    termCode: 'SEMESTER_1',
    subjectCode: 'ENGINEERING_MATHEMATICS',
    requirementType: CourseRequirementType.CORE,
    credits: 4,
  },
  {
    authorityCode: 'VIDYAVERSE',
    programCode: 'BTECH',
    levelCode: 'YEAR_1',
    termCode: 'SEMESTER_1',
    subjectCode: 'ENGINEERING_MECHANICS',
    requirementType: CourseRequirementType.CORE,
    credits: 3,
  },
  {
    authorityCode: 'VIDYAVERSE',
    programCode: 'MSC',
    levelCode: 'YEAR_1',
    termCode: 'SEMESTER_1',
    subjectCode: 'ADVANCED_PHYSICS',
    requirementType: CourseRequirementType.CORE,
    credits: 4,
  },
  {
    authorityCode: 'VIDYAVERSE',
    programCode: 'MTECH',
    levelCode: 'YEAR_1',
    termCode: 'SEMESTER_1',
    subjectCode: 'RESEARCH_METHODOLOGY',
    requirementType: CourseRequirementType.CORE,
    credits: 3,
  },
];
