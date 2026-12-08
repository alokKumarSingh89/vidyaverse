import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../../src/generated/prisma/client.js';

export function assertTestDatabase(): string {
  const databaseUrl = process.env.DATABASE_URL;

  if (process.env.NODE_ENV !== 'test' || !databaseUrl) {
    throw new Error('Test database required');
  }

  const url = new URL(databaseUrl);

  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== '/curriculum_test_db'
  ) {
    throw new Error('Unsafe test database');
  }

  return databaseUrl;
}

export function createTestDatabase(): PrismaClient {
  const adapter = new PrismaPg({
    connectionString: assertTestDatabase(),
    max: 5,
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
  });

  return new PrismaClient({
    adapter,
    errorFormat: 'minimal',
  });
}
