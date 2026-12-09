import { ConflictException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import type { PrismaService } from '../../database/prisma.service.js';

import { throwCatalogError } from './catalog-error.util.js';

const CATALOG_LOCK_NAMESPACE = 1447641922;
const CATALOG_LOCK_KEY = 1;

export async function acquireCatalogMutationLock(tx: Prisma.TransactionClient): Promise<void> {
  await tx.$executeRaw`
          SELECT pg_advisory_xact_lock(
            ${CATALOG_LOCK_NAMESPACE}::integer,
            ${CATALOG_LOCK_KEY}::integer
          )
        `;
}

export async function withCatalogMutation<T>(
  prisma: PrismaService,
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await prisma.$transaction(
      async (tx) => {
        await acquireCatalogMutationLock(tx);

        return operation(tx);
      },
      {
        isolationLevel: 'ReadCommitted',
        maxWait: 5000,
        timeout: 10000,
      },
    );
  } catch (error) {
    throwCatalogError(error);
  }
}

export function assertUnreferenced(count: number, message: string): void {
  if (count > 0) {
    throw new ConflictException(message);
  }
}

export function catalogPagination(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    hasNext: page * limit < total,
    hasPrevious: page > 1,
  };
}
