import type { PrismaClient } from '../../src/generated/prisma/client.js';

import { AcademicTermType } from '../../src/generated/prisma/enums.js';

import { ACADEMIC_PROGRAM_CATALOG } from './academic-program.catalog.js';

export async function seedAcademicPrograms(prisma: PrismaClient): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      const system = await tx.educationSystem.findUniqueOrThrow({
        where: {
          code: 'IN',
        },
      });

      for (const definition of ACADEMIC_PROGRAM_CATALOG) {
        const authority = await tx.academicAuthority.findUniqueOrThrow({
          where: {
            educationSystemId_code: {
              educationSystemId: system.id,
              code: definition.authorityCode,
            },
          },
        });

        const stage = await tx.educationStage.findUniqueOrThrow({
          where: {
            code: definition.stageCode,
          },
        });

        const program = await tx.academicProgram.upsert({
          where: {
            academicAuthorityId_code: {
              academicAuthorityId: authority.id,
              code: definition.code,
            },
          },

          create: {
            academicAuthorityId: authority.id,
            educationStageId: stage.id,
            code: definition.code,
            name: definition.name,
            type: definition.type,
            durationMonths: definition.durationMonths,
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
          await tx.academicProgramTranslation.upsert({
            where: {
              academicProgramId_locale: {
                academicProgramId: program.id,
                locale: translation.locale,
              },
            },

            create: {
              academicProgramId: program.id,
              ...translation,
            },

            update: {},
          });
        }

        for (const levelDefinition of definition.levels) {
          const level = await tx.academicLevel.upsert({
            where: {
              academicProgramId_code: {
                academicProgramId: program.id,
                code: levelDefinition.code,
              },
            },

            create: {
              academicProgramId: program.id,
              code: levelDefinition.code,
              name: levelDefinition.name,
              type: levelDefinition.type,
              sortOrder: levelDefinition.sortOrder,
            },

            update: {},
          });

          for (const translation of [
            {
              locale: 'en',
              name: levelDefinition.name,
            },
            {
              locale: 'hi',
              name: levelDefinition.hindiName,
            },
          ]) {
            await tx.academicLevelTranslation.upsert({
              where: {
                academicLevelId_locale: {
                  academicLevelId: level.id,
                  locale: translation.locale,
                },
              },

              create: {
                academicLevelId: level.id,
                ...translation,
              },

              update: {},
            });
          }

          for (let index = 0; index < definition.termsPerLevel; index++) {
            const semesterNumber =
              (levelDefinition.sortOrder - 1) * definition.termsPerLevel + index + 1;

            const annual = definition.termType === AcademicTermType.ANNUAL;

            const code = annual ? 'ANNUAL' : `SEMESTER_${semesterNumber}`;

            const name = annual ? 'Annual' : `Semester ${semesterNumber}`;

            await tx.academicTerm.upsert({
              where: {
                academicLevelId_code: {
                  academicLevelId: level.id,
                  code,
                },
              },

              create: {
                academicLevelId: level.id,
                academicProgramId: program.id,
                code,
                name,
                type: definition.termType,
                sortOrder: index + 1,
              },

              update: {},
            });
          }
        }
      }
    },
    {
      maxWait: 10000,
      timeout: 60000,
    },
  );
}
