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
    url.pathname !== '/curriculum_test_db' ||
    url.hash
  ) {
    throw new Error('Unsafe test database');
  }

  for (const [key, value] of url.searchParams) {
    if (key !== 'schema' || value !== 'public') {
      throw new Error(`Unsupported database query parameter: ${key}`);
    }
  }

  if (url.searchParams.getAll('schema').length > 1) {
    throw new Error('Duplicate database schema parameter');
  }

  url.searchParams.delete('schema');

  return url.toString();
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
