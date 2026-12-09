import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrismaClient } from '../src/generated/prisma/client.js';

import { createTestDatabase } from './helpers/test-database.js';

import { repairSeededCourseRelationships } from './helpers/repair-seeded-course-relationships.js';

import { auditAcademicIntegrity } from '../prisma/seed/academic-integrity-audit.js';

describe('Academic catalog database integrity', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = createTestDatabase();

    await prisma.$connect();

    await repairSeededCourseRelationships(prisma);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('uses the isolated test database', async () => {
    const databases = await prisma.$queryRaw<{ database: string }[]>`
      SELECT current_database() AS database
    `;

    expect(databases[0]?.database).toBe('curriculum_test_db');
  });

  it('contains seeded academic program courses', async () => {
    const count = await prisma.programCourse.count();

    expect(count).toBeGreaterThan(0);
  });

  it('has no invalid academic course relationships', async () => {
    const issues = await auditAcademicIntegrity(prisma);

    expect(issues).toEqual([]);
  });
});
