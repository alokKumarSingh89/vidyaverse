import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../../src/generated/prisma/client.js';

import { createCurriculumCloningFixture } from '../helpers/curriculum-cloning-test-fixture.js';

const databaseUrl = process.env.DATABASE_URL;

if (process.env.NODE_ENV !== 'test' || !databaseUrl) {
  throw new Error('Test database configuration required');
}

const url = new URL(databaseUrl);

if (
  !['postgres:', 'postgresql:'].includes(url.protocol) ||
  !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
  url.pathname !== '/curriculum_test_db' ||
  url.search ||
  url.hash
) {
  throw new Error('Unsafe Curriculum database');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: databaseUrl,
  }),
});

try {
  const fixture = await prisma.$transaction((tx) => createCurriculumCloningFixture(tx), {
    maxWait: 5000,
    timeout: 30000,
  });

  console.log(
    JSON.stringify({
      curriculumId: fixture.curriculum.id,
      versionId: fixture.version.id,
      actorUserId: fixture.actorUserId,
    }),
  );
} finally {
  await prisma.$disconnect();
}
