import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client.js';

import { seedAuthorization } from './seed/authorization.seed.js';

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  const url = new URL(databaseUrl);

  const allowedDatabases = ['/identity_db', '/identity_test_db'];

  if (
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    !allowedDatabases.includes(url.pathname)
  ) {
    throw new Error(
      'This seed entry point supports local Identity databases only',
    );
  }

  const adapter = new PrismaPg({
    connectionString: databaseUrl,

    max: 2,

    connectionTimeoutMillis: 5000,
  });

  const prisma = new PrismaClient({
    adapter,
  });

  try {
    await seedAuthorization(prisma);

    console.log('Identity authorization seed completed');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  console.error('Identity authorization seed failed');

  process.exitCode = 1;
});
