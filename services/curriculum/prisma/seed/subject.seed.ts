import type { PrismaClient } from '../../src/generated/prisma/client.js';

import { SUBJECT_CATALOG } from './subject.catalog.js';

import { PROGRAM_COURSE_CATALOG } from './program-course.catalog.js';

export async function seedSubjects(prisma: PrismaClient): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const system = await tx.educationSystem.findUniqueOrThrow({
      where: {
        code: 'IN',
      },
    });

    const subjectsByAuthority = new Map<string, Set<string>>();

    subjectsByAuthority.set('VIDYAVERSE', new Set(SUBJECT_CATALOG.map((subject) => subject.code)));

    for (const course of PROGRAM_COURSE_CATALOG) {
      const codes = subjectsByAuthority.get(course.authorityCode) ?? new Set<string>();

      codes.add(course.subjectCode);

      subjectsByAuthority.set(course.authorityCode, codes);
    }

    for (const [authorityCode, subjectCodes] of subjectsByAuthority) {
      const authority = await tx.academicAuthority.findUniqueOrThrow({
        where: {
          educationSystemId_code: {
            educationSystemId: system.id,
            code: authorityCode,
          },
        },
      });

      for (const subjectCode of subjectCodes) {
        const definition = SUBJECT_CATALOG.find((subject) => subject.code === subjectCode);

        if (!definition) {
          throw new Error(`Missing subject seed definition: ${subjectCode}`);
        }

        const subject = await tx.subject.upsert({
          where: {
            academicAuthorityId_code: {
              academicAuthorityId: authority.id,
              code: definition.code,
            },
          },

          create: {
            academicAuthorityId: authority.id,
            code: definition.code,
            name: definition.name,
          },

          update: {},
        });

        for (const translation of [
          {
            locale: 'en',
            name: definition.name,
          },
          {
            locale: 'hi',
            name: definition.hindiName,
          },
        ]) {
          await tx.subjectTranslation.upsert({
            where: {
              subjectId_locale: {
                subjectId: subject.id,
                locale: translation.locale,
              },
            },

            create: {
              subjectId: subject.id,
              ...translation,
            },

            update: {},
          });
        }
      }
    }
  });
}
