import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { SessionRevocationReason } from '../../../generated/prisma/enums.js';

@Injectable()
export class RoleSessionInvalidationService {
  async invalidate(
    transaction: Prisma.TransactionClient,

    userId: string,
  ): Promise<number> {
    return transaction.$executeRaw`
      UPDATE sessions
      SET
        status = 'REVOKED',
        revoked_at = clock_timestamp(),
        revocation_reason =
          ${SessionRevocationReason.SECURITY_POLICY}
            ::"SessionRevocationReason",
        updated_at = clock_timestamp()
      WHERE user_id = ${userId}::uuid
        AND status = 'ACTIVE'
        AND revoked_at IS NULL
    `;
  }
}
