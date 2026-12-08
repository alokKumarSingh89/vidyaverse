import type { Prisma, PrismaClient } from '../../src/generated/prisma/client.js';

class TestRollback extends Error {}

export async function withRollbackTransaction(
  prisma: PrismaClient,
  operation: (tx: Prisma.TransactionClient) => Promise<void>,
): Promise<void> {
  const rollback = new TestRollback('Intentional test rollback');

  try {
    await prisma.$transaction(
      async (tx) => {
        await operation(tx);

        throw rollback;
      },
      {
        isolationLevel: 'ReadCommitted',
        maxWait: 10000,
        timeout: 30000,
      },
    );
  } catch (error) {
    if (error === rollback) {
      return;
    }

    throw error;
  }

  throw new Error('Rollback-only transaction unexpectedly committed');
}
