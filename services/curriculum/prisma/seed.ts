import { seedCurriculum } from './seed/curriculum.seed.js';
import { seedDemoCurricula } from './seed/demo-curriculum.seed.js';
import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client.js';

import { seedAcademicCatalog } from './seed/academic-catalog.seed.js';

import { seedAcademicPrograms } from './seed/academic-program.seed.js';

import { seedSubjects } from './seed/subject.seed.js';

import { seedProgramCourses } from './seed/program-course.seed.js';

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  const environment = process.env.NODE_ENV;

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is missing');
  }

  if (!['development', 'test'].includes(environment ?? '')) {
    throw new Error(`Invalid NODE_ENV: ${environment ?? 'undefined'}`);
  }

  const url = new URL(databaseUrl);

  const expectedDatabase = environment === 'test' ? '/curriculum_test_db' : '/curriculum_db';

  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== expectedDatabase ||
    url.hash
  ) {
    throw new Error('Unsafe seed database configuration');
  }

  for (const [key, value] of url.searchParams) {
    if (key !== 'schema' || value !== 'public') {
      throw new Error(`Unsupported database query parameter: ${key}`);
    }
  }

  if (url.searchParams.getAll('schema').length > 1) {
    throw new Error('Duplicate database schema parameter');
  }

  // PostgreSQL uses the public schema by default.
  url.searchParams.delete('schema');

  console.log('Seed configuration validated');
  console.log(`Environment: ${environment}`);
  console.log(`Database: ${url.pathname.slice(1)}`);
  console.log(`Host: ${url.hostname}`);
  console.log(`Port: ${url.port || '5432'}`);

  const adapter = new PrismaPg({
    connectionString: url.toString(),
    max: 2,
    connectionTimeoutMillis: 5000,
  });

  const prisma = new PrismaClient({
    adapter,
    errorFormat: 'pretty',
  });

  try {
    console.log('[1/5] Connecting to PostgreSQL...');

    await prisma.$connect();

    await prisma.$queryRaw`SELECT 1`;

    console.log('[1/5] PostgreSQL connected');

    console.log('[2/5] Seeding academic catalog...');

    await seedAcademicCatalog(prisma);

    console.log('[2/5] Academic catalog completed');

    console.log('[3/5] Seeding academic programs...');

    await seedAcademicPrograms(prisma);

    console.log('[3/5] Academic programs completed');

    console.log('[4/5] Seeding subjects...');

    await seedSubjects(prisma);

    console.log('[4/5] Subjects completed');

    console.log('[5/5] Seeding program courses...');

    await seedProgramCourses(prisma);

    await seedCurriculum(prisma);

    if (process.env.SEED_DEMO_CURRICULA === 'true') {
      if (environment !== 'development') {
        throw new Error('Demo curricula may only be seeded in development');
      }

      await seedDemoCurricula(prisma);
    }

    console.log('[5/5] Program courses completed');

    console.table({
      educationSystems: await prisma.educationSystem.count(),
      academicAuthorities: await prisma.academicAuthority.count(),
      educationStages: await prisma.educationStage.count(),
      academicPrograms: await prisma.academicProgram.count(),
      academicLevels: await prisma.academicLevel.count(),
      academicTerms: await prisma.academicTerm.count(),
      subjects: await prisma.subject.count(),
      programCourses: await prisma.programCourse.count(),
      curricula: await prisma.curriculum.count(),
      curriculumVersions: await prisma.curriculumVersion.count(),
      curriculumUnits: await prisma.curriculumUnit.count(),
      learningConcepts: await prisma.learningConcept.count(),
      learningObjectives: await prisma.learningObjective.count(),
      learningExperiences: await prisma.learningExperience.count(),
    });

    console.log('Academic catalog seeded successfully');
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error('\nAcademic catalog seed failed');

  if (error instanceof Error) {
    const message = error.message.replace(
      /postgres(?:ql)?:\/\/[^\s"'`]+/gi,
      '[REDACTED_DATABASE_URL]',
    );

    console.error('Error name:', error.name);
    console.error('Error message:', message);

    if ('code' in error) {
      console.error('Error code:', error.code);
    }
  } else {
    console.error('Unknown seed error');
  }

  process.exitCode = 1;
});
