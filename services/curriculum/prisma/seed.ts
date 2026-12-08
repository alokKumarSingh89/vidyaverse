import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client.js';

import { seedAcademicCatalog } from './seed/academic-catalog.seed.js';

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl || !['development', 'test'].includes(process.env.NODE_ENV ?? '')) {
    throw new Error('Local seed configuration required');
  }

  const url = new URL(databaseUrl);

  const expectedDatabase =
    process.env.NODE_ENV === 'test' ? '/curriculum_test_db' : '/curriculum_db';

  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== expectedDatabase
  ) {
    throw new Error('Unsafe seed database configuration');
  }

  const adapter = new PrismaPg({
    connectionString: databaseUrl,
    max: 2,
  });

  const prisma = new PrismaClient({ adapter });

  try {
    await seedAcademicCatalog(prisma);

    console.log('Academic catalog seeded successfully');
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch(() => {
  console.error('Academic catalog seed failed');
  process.exitCode = 1;
});
