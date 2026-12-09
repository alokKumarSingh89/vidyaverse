import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrismaClient } from '../src/generated/prisma/client.js';

import { acquireCatalogMutationLock } from '../src/modules/academic-catalog/utils/catalog-transaction.util.js';

import { createTestDatabase } from './helpers/test-database.js';

const LOCK_NAMESPACE = 1447641922;
const LOCK_KEY = 1;

function deferred() {
  let resolve!: () => void;

  const promise = new Promise<void>((complete) => {
    resolve = complete;
  });

  return { promise, resolve };
}

describe('Academic catalog transaction locking', () => {
  let first: PrismaClient;
  let second: PrismaClient;

  beforeAll(async () => {
    first = createTestDatabase();
    second = createTestDatabase();

    await Promise.all([first.$connect(), second.$connect()]);
  });

  afterAll(async () => {
    await Promise.all([first?.$disconnect(), second?.$disconnect()]);
  });

  it('uses the isolated curriculum test database', async () => {
    const rows = await first.$queryRaw<{ database: string }[]>`
      SELECT current_database() AS database
    `;

    expect(rows[0]?.database).toBe('curriculum_test_db');
  });

  it('prevents another transaction from acquiring the same lock', async () => {
    const acquired = deferred();
    const release = deferred();

    const holder = first.$transaction(
      async (tx) => {
        await acquireCatalogMutationLock(tx);

        acquired.resolve();

        await release.promise;
      },
      { timeout: 10000 },
    );

    try {
      await Promise.race([
        acquired.promise,
        holder.then(() => {
          throw new Error('Lock holder finished unexpectedly');
        }),
      ]);

      const result = await second.$transaction(async (tx) => {
        return tx.$queryRaw<{ acquired: boolean }[]>`
            SELECT pg_try_advisory_xact_lock(
              ${LOCK_NAMESPACE}::integer,
              ${LOCK_KEY}::integer
            ) AS acquired
          `;
      });

      expect(result[0]?.acquired).toBe(false);
    } finally {
      release.resolve();

      await holder;
    }
  }, 15000);

  it('releases the advisory lock after commit', async () => {
    await first.$transaction(async (tx) => {
      await acquireCatalogMutationLock(tx);
    });

    const result = await second.$transaction(async (tx) => {
      return tx.$queryRaw<{ acquired: boolean }[]>`
          SELECT pg_try_advisory_xact_lock(
            ${LOCK_NAMESPACE}::integer,
            ${LOCK_KEY}::integer
          ) AS acquired
        `;
    });

    expect(result[0]?.acquired).toBe(true);
  });

  it('releases the advisory lock after rollback', async () => {
    await expect(
      first.$transaction(async (tx) => {
        await acquireCatalogMutationLock(tx);

        throw new Error('Intentional rollback');
      }),
    ).rejects.toThrow('Intentional rollback');

    const result = await second.$transaction(async (tx) => {
      return tx.$queryRaw<{ acquired: boolean }[]>`
          SELECT pg_try_advisory_xact_lock(
            ${LOCK_NAMESPACE}::integer,
            ${LOCK_KEY}::integer
          ) AS acquired
        `;
    });

    expect(result[0]?.acquired).toBe(true);
  });

  it('allows the same transaction to acquire the lock again', async () => {
    await first.$transaction(async (tx) => {
      await acquireCatalogMutationLock(tx);
      await acquireCatalogMutationLock(tx);
    });
  });
});
