import 'reflect-metadata';

import { Test } from '@nestjs/testing';

import type { TestingModule } from '@nestjs/testing';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { AUTHORIZATION_TRANSACTION_LOCK } from '../src/modules/authorization/constants/authorization-lock.constants.js';

import { acquireRoleManagementLock } from '../src/modules/authorization/utils/authorization-lock.util.js';

function deferred() {
  let resolve!: () => void;

  const promise = new Promise<void>((complete) => {
    resolve = complete;
  });

  return {
    promise,
    resolve,
  };
}

describe('Authorization transaction lock integration', () => {
  let module: TestingModule;

  let prisma: PrismaService;

  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');

    if (
      process.env.NODE_ENV !== 'test' ||
      !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
      databaseUrl.pathname !== '/identity_test_db' ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error(
        'Authorization lock tests require an isolated test environment',
      );
    }

    const { AppModule } = await import('../src/app.module.js');

    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    await module.init();

    prisma = module.get(PrismaService);
  });

  afterAll(async () => {
    await module?.close();
  });

  it('prevents another transaction from acquiring a held lock', async () => {
    const acquired = deferred();

    const release = deferred();

    const first = prisma.$transaction(
      async (transaction) => {
        await acquireRoleManagementLock(transaction);

        acquired.resolve();

        await release.promise;
      },
      {
        maxWait: 5000,
        timeout: 10000,
      },
    );

    try {
      await Promise.race([
        acquired.promise,
        first.then(() => {
          throw new Error('First transaction completed unexpectedly');
        }),
      ]);

      const result = await prisma.$transaction(
        async (transaction) => {
          return transaction.$queryRaw<Array<{ acquired: boolean }>>`
            SELECT pg_try_advisory_xact_lock(
              ${AUTHORIZATION_TRANSACTION_LOCK.namespace}::integer,
              ${AUTHORIZATION_TRANSACTION_LOCK.roleManagement}::integer
            ) AS acquired
          `;
        },
        {
          maxWait: 3000,
          timeout: 5000,
        },
      );

      expect(result[0]?.acquired).toBe(false);
    } finally {
      release.resolve();

      await first;
    }
  });

  it('releases the authorization lock after commit', async () => {
    await prisma.$transaction(async (transaction) => {
      await acquireRoleManagementLock(transaction);
    });

    const result = await prisma.$transaction(async (transaction) => {
      return transaction.$queryRaw<Array<{ acquired: boolean }>>`
          SELECT pg_try_advisory_xact_lock(
            ${AUTHORIZATION_TRANSACTION_LOCK.namespace}::integer,
            ${AUTHORIZATION_TRANSACTION_LOCK.roleManagement}::integer
          ) AS acquired
        `;
    });

    expect(result[0]?.acquired).toBe(true);
  });

  it('releases the authorization lock after rollback', async () => {
    const failure = new Error('Intentional transaction rollback');

    await expect(
      prisma.$transaction(async (transaction) => {
        await acquireRoleManagementLock(transaction);

        throw failure;
      }),
    ).rejects.toThrow('Intentional transaction rollback');

    const result = await prisma.$transaction(async (transaction) => {
      return transaction.$queryRaw<Array<{ acquired: boolean }>>`
          SELECT pg_try_advisory_xact_lock(
            ${AUTHORIZATION_TRANSACTION_LOCK.namespace}::integer,
            ${AUTHORIZATION_TRANSACTION_LOCK.roleManagement}::integer
          ) AS acquired
        `;
    });

    expect(result[0]?.acquired).toBe(true);
  });
});
