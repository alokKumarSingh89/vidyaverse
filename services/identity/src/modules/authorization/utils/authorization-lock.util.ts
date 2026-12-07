import type { Prisma } from '../../../generated/prisma/client.js';

import { AUTHORIZATION_TRANSACTION_LOCK } from '../constants/authorization-lock.constants.js';

export async function acquireRoleManagementLock(
  transaction: Prisma.TransactionClient,
): Promise<void> {
  await transaction.$executeRaw`
    SELECT pg_advisory_xact_lock(
      ${AUTHORIZATION_TRANSACTION_LOCK.namespace}::integer,
      ${AUTHORIZATION_TRANSACTION_LOCK.roleManagement}::integer
    )
  `;
}
