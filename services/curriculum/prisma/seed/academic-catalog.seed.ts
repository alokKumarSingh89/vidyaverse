import type { PrismaClient } from '../../src/generated/prisma/client.js';

import { AcademicAuthorityType, CatalogStatus } from '../../src/generated/prisma/enums.js';

import { EDUCATION_STAGE_CATALOG } from '../../src/modules/education-stage/constants/education-stage.constants.js';

export async function seedAcademicCatalog(prisma: PrismaClient): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const india = await tx.educationSystem.upsert({
      where: {
        code: 'IN',
      },

      create: {
        code: 'IN',
        name: 'Indian Education System',
        countryCode: 'IN',
        status: CatalogStatus.ACTIVE,
      },

      update: {},
    });

    await tx.educationSystem.upsert({
      where: {
        code: 'INTERNATIONAL',
      },

      create: {
        code: 'INTERNATIONAL',
        name: 'International Education',
        status: CatalogStatus.ACTIVE,
      },

      update: {},
    });

    const authorities = [
      {
        code: 'CBSE',
        name: 'Central Board of Secondary Education',
        shortName: 'CBSE',
        type: AcademicAuthorityType.SCHOOL_BOARD,
        website: 'https://www.cbse.gov.in',
      },
      {
        code: 'CISCE',
        name: 'Council for the Indian School Certificate Examinations',
        shortName: 'CISCE',
        type: AcademicAuthorityType.SCHOOL_BOARD,
        website: 'https://cisce.org',
      },
      {
        code: 'VIDYAVERSE',
        name: 'VidyaVerse Independent Learning',
        shortName: 'VidyaVerse',
        type: AcademicAuthorityType.INDEPENDENT,
      },
    ];

    for (const authority of authorities) {
      await tx.academicAuthority.upsert({
        where: {
          educationSystemId_code: {
            educationSystemId: india.id,
            code: authority.code,
          },
        },

        create: {
          ...authority,
          educationSystemId: india.id,
          status: CatalogStatus.ACTIVE,
        },

        update: {},
      });
    }

    for (const stage of EDUCATION_STAGE_CATALOG) {
      await tx.educationStage.upsert({
        where: {
          code: stage.code,
        },

        create: {
          ...stage,
          status: CatalogStatus.ACTIVE,
        },

        update: {},
      });
    }
  });
}
