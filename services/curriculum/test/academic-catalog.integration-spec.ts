import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrismaClient } from '../src/generated/prisma/client.js';

import { AcademicAuthorityType, CatalogStatus } from '../src/generated/prisma/enums.js';

import { EDUCATION_STAGE_CATALOG } from '../src/modules/education-stage/constants/education-stage.constants.js';

import { seedAcademicCatalog } from '../prisma/seed/academic-catalog.seed.js';

import { createTestDatabase } from './helpers/test-database.js';

describe('Academic catalog PostgreSQL integration', () => {
  let prisma: PrismaClient;

  const createdSystemIds = new Set<string>();

  async function createSystem() {
    const system = await prisma.educationSystem.create({
      data: {
        code: `TEST-${randomUUID()}`,
        name: 'Integration Test System',
      },
    });

    createdSystemIds.add(system.id);

    return system;
  }

  beforeAll(async () => {
    prisma = createTestDatabase();

    await prisma.$connect();

    await seedAcademicCatalog(prisma);
  });

  afterAll(async () => {
    if (!prisma) {
      return;
    }

    try {
      const ids = [...createdSystemIds];

      await prisma.$transaction([
        prisma.academicAuthority.deleteMany({
          where: {
            educationSystemId: {
              in: ids,
            },
          },
        }),

        prisma.educationSystem.deleteMany({
          where: {
            id: {
              in: ids,
            },
          },
        }),
      ]);
    } finally {
      await prisma.$disconnect();
    }
  });

  it('connects to the isolated test database', async () => {
    const rows = await prisma.$queryRaw<{ database: string }[]>`
      SELECT current_database() AS database
    `;

    expect(rows[0]?.database).toBe('curriculum_test_db');
  });

  it('seeds the Indian education system', async () => {
    const system = await prisma.educationSystem.findUniqueOrThrow({
      where: {
        code: 'IN',
      },
    });

    expect(system.countryCode).toBe('IN');
    expect(system.status).toBe(CatalogStatus.ACTIVE);
  });

  it('seeds international education support', async () => {
    expect(
      await prisma.educationSystem.findUnique({
        where: {
          code: 'INTERNATIONAL',
        },
      }),
    ).not.toBeNull();
  });

  it.each(EDUCATION_STAGE_CATALOG)('persists education stage $code', async (stage) => {
    const persisted = await prisma.educationStage.findUniqueOrThrow({
      where: {
        code: stage.code,
      },
    });

    expect(persisted).toMatchObject({
      code: stage.code,
      name: stage.name,
      sortOrder: stage.sortOrder,
    });
  });

  it('persists the CBSE academic authority', async () => {
    const system = await prisma.educationSystem.findUniqueOrThrow({
      where: {
        code: 'IN',
      },
    });

    const authority = await prisma.academicAuthority.findUniqueOrThrow({
      where: {
        educationSystemId_code: {
          educationSystemId: system.id,
          code: 'CBSE',
        },
      },
    });

    expect(authority.type).toBe(AcademicAuthorityType.SCHOOL_BOARD);
  });

  it('supports university academic authorities', async () => {
    const system = await createSystem();

    const authority = await prisma.academicAuthority.create({
      data: {
        educationSystemId: system.id,
        code: 'TEST_UNIVERSITY',
        name: 'Test University',
        type: AcademicAuthorityType.UNIVERSITY,
      },
    });

    expect(authority.type).toBe(AcademicAuthorityType.UNIVERSITY);
  });

  it('rejects duplicate education system codes', async () => {
    const system = await createSystem();

    await expect(
      prisma.educationSystem.create({
        data: {
          code: system.code,
          name: 'Duplicate System',
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('rejects duplicate authority codes within a system', async () => {
    const system = await createSystem();

    const data = {
      educationSystemId: system.id,
      code: 'TEST_BOARD',
      name: 'Test Board',
      type: AcademicAuthorityType.SCHOOL_BOARD,
    };

    await prisma.academicAuthority.create({ data });

    await expect(prisma.academicAuthority.create({ data })).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('rejects authorities with unknown education systems', async () => {
    await expect(
      prisma.academicAuthority.create({
        data: {
          educationSystemId: randomUUID(),
          code: 'INVALID',
          name: 'Invalid Authority',
          type: AcademicAuthorityType.UNIVERSITY,
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });
  });

  it('protects education systems referenced by authorities', async () => {
    const system = await createSystem();

    await prisma.academicAuthority.create({
      data: {
        educationSystemId: system.id,
        code: 'TEST_BOARD',
        name: 'Test Board',
        type: AcademicAuthorityType.SCHOOL_BOARD,
      },
    });

    await expect(
      prisma.educationSystem.delete({
        where: {
          id: system.id,
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });
  });

  it('seeds the catalog idempotently', async () => {
    const before = await Promise.all([
      prisma.educationSystem.count(),
      prisma.academicAuthority.count(),
      prisma.educationStage.count(),
    ]);

    await seedAcademicCatalog(prisma);

    const after = await Promise.all([
      prisma.educationSystem.count(),
      prisma.academicAuthority.count(),
      prisma.educationStage.count(),
    ]);

    expect(after).toEqual(before);
  });
});
