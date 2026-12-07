import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../../src/generated/prisma/client.js';

export interface IsolatedPostgresSchema {
  readonly schema: string;

  readonly prisma: PrismaClient;

  dispose(): Promise<void>;
}

function getTestDatabaseUrl(): URL {
  if (process.env.NODE_ENV !== 'test' || !process.env.DATABASE_URL) {
    throw new Error('Test database configuration required');
  }

  const url = new URL(process.env.DATABASE_URL);

  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== '/identity_test_db'
  ) {
    throw new Error('Unsafe test database configuration');
  }

  return url;
}

export async function createIsolatedPostgresSchema(): Promise<IsolatedPostgresSchema> {
  const databaseUrl = getTestDatabaseUrl();

  const schema = `bootstrap_${randomUUID().replaceAll('-', '')}`;

  const cleanupUrl = new URL(databaseUrl);

  cleanupUrl.searchParams.delete('schema');

  const cleanupClient = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: cleanupUrl.toString(),

      max: 1,

      connectionTimeoutMillis: 5000,
    }),
  });

  const migrationUrl = new URL(databaseUrl);

  migrationUrl.searchParams.set('schema', schema);

  const runtimeUrl = new URL(databaseUrl);

  runtimeUrl.searchParams.delete('schema');

  runtimeUrl.searchParams.set('options', `-c search_path=${schema}`);

  let prisma: PrismaClient | undefined;

  let disposed = false;

  async function dispose(): Promise<void> {
    if (disposed) {
      return;
    }

    disposed = true;

    try {
      await prisma?.$disconnect();

      if (!/^bootstrap_[a-f0-9]{32}$/.test(schema)) {
        throw new Error('Invalid isolated schema identifier');
      }

      await cleanupClient.$executeRawUnsafe(
        `DROP SCHEMA IF EXISTS "${schema}" CASCADE`,
      );
    } finally {
      await cleanupClient.$disconnect();
    }
  }

  try {
    await cleanupClient.$connect();

    await cleanupClient.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);

    execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
      env: {
        ...process.env,

        DATABASE_URL: migrationUrl.toString(),
      },

      stdio: 'pipe',

      timeout: 120_000,
    });

    prisma = new PrismaClient({
      adapter: new PrismaPg(
        {
          connectionString: runtimeUrl.toString(),

          max: 5,

          connectionTimeoutMillis: 5000,
        },
        {
          schema,
        },
      ),
    });

    await prisma.$connect();

    const rows = await prisma.$queryRaw<Array<{ schema: string }>>`
        SELECT current_schema() AS schema
      `;

    if (rows[0]?.schema !== schema) {
      throw new Error('Incorrect isolated PostgreSQL schema');
    }

    return {
      schema,

      prisma,

      dispose,
    };
  } catch (error) {
    await dispose();

    throw error;
  }
}
