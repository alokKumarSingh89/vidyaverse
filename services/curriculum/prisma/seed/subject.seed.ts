import type { PrismaClient } from '../../src/generated/prisma/client.js';

import { SUBJECT_CATALOG } from './subject.catalog.js';

export async function seedSubjects(prisma: PrismaClient): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const system = await tx.educationSystem.findUniqueOrThrow({
      where: {
        code: 'IN',
      },
    });

    const authority = await tx.academicAuthority.findUniqueOrThrow({
      where: {
        educationSystemId_code: {
          educationSystemId: system.id,
          code: 'VIDYAVERSE',
        },
      },
    });

    for (const definition of SUBJECT_CATALOG) {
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
  });
}
