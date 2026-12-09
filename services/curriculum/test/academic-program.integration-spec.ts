import { repairSeededCourseRelationships } from './helpers/repair-seeded-course-relationships.js';

import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrismaClient } from '../src/generated/prisma/client.js';

import {
  AcademicProgramType,
  AcademicLevelType,
  AcademicTermType,
  CourseRequirementType,
} from '../src/generated/prisma/enums.js';

import { createTestDatabase } from './helpers/test-database.js';

import { seedAcademicCatalog } from '../prisma/seed/academic-catalog.seed.js';

import { seedAcademicPrograms } from '../prisma/seed/academic-program.seed.js';

import { seedSubjects } from '../prisma/seed/subject.seed.js';

import { seedProgramCourses } from '../prisma/seed/program-course.seed.js';

describe('Academic program PostgreSQL integration', () => {
  let prisma: PrismaClient;

  async function seedAll(): Promise<void> {
    await seedAcademicCatalog(prisma);
    await seedAcademicPrograms(prisma);
    await seedSubjects(prisma);
    await repairSeededCourseRelationships(prisma);
    await seedProgramCourses(prisma);
  }

  beforeAll(async () => {
    prisma = createTestDatabase();

    await prisma.$connect();

    await seedAll();
  }, 120000);

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  async function findProgram(code: string) {
    const authorityCode = [
      'PRIMARY_SCHOOL',
      'MIDDLE_SCHOOL',
      'SECONDARY_SCHOOL',
      'SENIOR_SECONDARY_SCHOOL',
    ].includes(code)
      ? 'CBSE'
      : 'VIDYAVERSE';

    const system = await prisma.educationSystem.findUniqueOrThrow({
      where: {
        code: 'IN',
      },
    });

    const authority = await prisma.academicAuthority.findUniqueOrThrow({
      where: {
        educationSystemId_code: {
          educationSystemId: system.id,
          code: authorityCode,
        },
      },
    });

    return prisma.academicProgram.findUniqueOrThrow({
      where: {
        academicAuthorityId_code: {
          academicAuthorityId: authority.id,
          code,
        },
      },
      include: {
        levels: {
          orderBy: {
            sortOrder: 'asc',
          },
          include: {
            terms: {
              orderBy: {
                sortOrder: 'asc',
              },
            },
          },
        },
        translations: true,
      },
    });
  }

  it('persists LKG and UKG', async () => {
    const program = await findProgram('EARLY_CHILDHOOD');

    expect(program.type).toBe(AcademicProgramType.EARLY_CHILDHOOD);

    expect(program.levels.map((level) => level.code)).toEqual(['LKG', 'UKG']);
  });

  it('persists primary school levels', async () => {
    const program = await findProgram('PRIMARY_SCHOOL');

    expect(program.levels).toHaveLength(5);
  });

  it('persists middle school levels', async () => {
    const program = await findProgram('MIDDLE_SCHOOL');

    expect(program.levels.map((level) => level.code)).toEqual(['CLASS_6', 'CLASS_7', 'CLASS_8']);
  });

  it('persists secondary school levels', async () => {
    const program = await findProgram('SECONDARY_SCHOOL');

    expect(program.levels).toHaveLength(2);
  });

  it('persists senior secondary school levels', async () => {
    const program = await findProgram('SENIOR_SECONDARY_SCHOOL');

    expect(program.levels.map((level) => level.code)).toEqual(['CLASS_11', 'CLASS_12']);
  });

  it('supports eight BTech semesters', async () => {
    const program = await findProgram('BTECH');

    expect(program.type).toBe(AcademicProgramType.BACHELOR);

    expect(program.levels).toHaveLength(4);

    const terms = program.levels.flatMap((level) => level.terms);

    expect(terms).toHaveLength(8);

    expect(terms.map((term) => term.code)).toEqual(
      Array.from({ length: 8 }, (_, index) => `SEMESTER_${index + 1}`),
    );
  });

  it.each(['MSC', 'MTECH', 'MBA'])('supports postgraduate program %s', async (code) => {
    const program = await findProgram(code);

    expect(program.type).toBe(AcademicProgramType.MASTER);

    expect(program.levels.flatMap((level) => level.terms)).toHaveLength(4);
  });

  it('persists Hindi program translations', async () => {
    const program = await findProgram('BTECH');

    expect(program.translations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          locale: 'hi',
          name: 'प्रौद्योगिकी स्नातक',
        }),
      ]),
    );
  });

  it('persists Hindi academic level translations', async () => {
    const program = await findProgram('MIDDLE_SCHOOL');

    const level = program.levels[0]!;

    const translation = await prisma.academicLevelTranslation.findUniqueOrThrow({
      where: {
        academicLevelId_locale: {
          academicLevelId: level.id,
          locale: 'hi',
        },
      },
    });

    expect(translation.name).toBe('कक्षा 6');
  });

  it('reuses Mathematics across Class 6 to 8', async () => {
    const program = await findProgram('MIDDLE_SCHOOL');

    const courses = await prisma.programCourse.findMany({
      where: {
        academicProgramId: program.id,
        code: 'MATHEMATICS',
      },
    });

    expect(courses).toHaveLength(3);

    expect(new Set(courses.map((course) => course.subjectId)).size).toBe(1);
  });

  it('supports credits for degree courses', async () => {
    const program = await findProgram('BTECH');

    const course = await prisma.programCourse.findFirstOrThrow({
      where: {
        academicProgramId: program.id,
        code: 'ENGINEERING_MATHEMATICS',
      },
    });

    expect(course.credits?.toNumber()).toBe(4);
  });

  it('allows school courses without credits', async () => {
    const program = await findProgram('MIDDLE_SCHOOL');

    const course = await prisma.programCourse.findFirstOrThrow({
      where: {
        academicProgramId: program.id,
        code: 'MATHEMATICS',
      },
    });

    expect(course.credits).toBeNull();
  });

  it('rejects duplicate levels in the same program', async () => {
    const program = await findProgram('BTECH');

    const level = program.levels[0]!;

    await expect(
      prisma.academicLevel.create({
        data: {
          academicProgramId: program.id,
          code: level.code,
          name: 'Duplicate Level',
          type: AcademicLevelType.YEAR,
          sortOrder: 999,
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('rejects a term linked to another program level', async () => {
    const btech = await findProgram('BTECH');
    const msc = await findProgram('MSC');

    await expect(
      prisma.academicTerm.create({
        data: {
          academicProgramId: msc.id,
          academicLevelId: btech.levels[0]!.id,
          code: 'INVALID_TERM',
          name: 'Invalid Term',
          type: AcademicTermType.SEMESTER,
          sortOrder: 999,
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });
  });

  it('rejects courses linked to another program term', async () => {
    const btech = await findProgram('BTECH');
    const msc = await findProgram('MSC');

    const course = await prisma.programCourse.findFirstOrThrow({
      where: {
        academicProgramId: btech.id,
      },
    });

    await expect(
      prisma.programCourse.create({
        data: {
          academicProgramId: msc.id,
          academicTermId: course.academicTermId,
          subjectId: course.subjectId,
          code: 'INVALID_COURSE',
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });
  });

  it('rejects negative course credits', async () => {
    const program = await findProgram('BTECH');

    const course = await prisma.programCourse.findFirstOrThrow({
      where: {
        academicProgramId: program.id,
      },
    });

    await expect(
      prisma.programCourse.create({
        data: {
          academicProgramId: program.id,
          academicTermId: course.academicTermId,
          subjectId: course.subjectId,
          code: `TEST-${randomUUID()}`,
          credits: -1,
        },
      }),
    ).rejects.toThrow();
  });

  it('supports elective courses and specializations', async () => {
    const program = await findProgram('BTECH');

    const existingCourse = await prisma.programCourse.findFirstOrThrow({
      where: {
        academicProgramId: program.id,
      },
    });

    const specialization = await prisma.academicSpecialization.create({
      data: {
        academicProgramId: program.id,
        code: `TEST-${randomUUID()}`,
        name: 'Test Computer Science',
      },
    });

    let courseId: string | undefined;

    try {
      const course = await prisma.programCourse.create({
        data: {
          academicProgramId: program.id,
          academicTermId: existingCourse.academicTermId,
          academicSpecializationId: specialization.id,
          subjectId: existingCourse.subjectId,
          code: `TEST-${randomUUID()}`,
          requirementType: CourseRequirementType.ELECTIVE,
          credits: 3,
        },
      });

      courseId = course.id;

      expect(course.requirementType).toBe(CourseRequirementType.ELECTIVE);

      expect(course.academicSpecializationId).toBe(specialization.id);
    } finally {
      if (courseId) {
        await prisma.programCourse.deleteMany({
          where: {
            id: courseId,
          },
        });
      }

      await prisma.academicSpecialization.deleteMany({
        where: {
          id: specialization.id,
        },
      });
    }
  });

  it('rejects specializations belonging to another program', async () => {
    const btech = await findProgram('BTECH');
    const msc = await findProgram('MSC');

    const course = await prisma.programCourse.findFirstOrThrow({
      where: {
        academicProgramId: btech.id,
      },
    });

    const specialization = await prisma.academicSpecialization.create({
      data: {
        academicProgramId: msc.id,
        code: `TEST-${randomUUID()}`,
        name: 'Test Specialization',
      },
    });

    try {
      await expect(
        prisma.programCourse.create({
          data: {
            academicProgramId: btech.id,
            academicTermId: course.academicTermId,
            academicSpecializationId: specialization.id,
            subjectId: course.subjectId,
            code: `TEST-${randomUUID()}`,
          },
        }),
      ).rejects.toMatchObject({
        code: 'P2003',
      });
    } finally {
      await prisma.academicSpecialization.deleteMany({
        where: {
          id: specialization.id,
        },
      });
    }
  });

  it('protects programs with existing academic levels', async () => {
    const program = await findProgram('BTECH');

    await expect(
      prisma.academicProgram.delete({
        where: {
          id: program.id,
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });
  });

  it('seeds academic structures idempotently', async () => {
    async function counts() {
      return Promise.all([
        prisma.academicProgram.count(),
        prisma.academicLevel.count(),
        prisma.academicTerm.count(),
        prisma.subject.count(),
        prisma.programCourse.count(),
        prisma.academicProgramTranslation.count(),
        prisma.academicLevelTranslation.count(),
        prisma.subjectTranslation.count(),
      ]);
    }

    const before = await counts();

    await seedAll();

    expect(await counts()).toEqual(before);
  }, 120000);
});
