import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

export interface RolePermissionInvalidationResult {
  readonly affectedUsers: number;
  readonly revokedSessions: number;
}

@Injectable()
export class RolePermissionInvalidationService {
  async invalidate(
    transaction: Prisma.TransactionClient,
    roleId: string,
  ): Promise<RolePermissionInvalidationResult> {
    const affectedUsers = await transaction.$executeRaw`
      UPDATE users
      SET
        auth_version = auth_version + 1,
        updated_at = clock_timestamp()
      WHERE id IN (
        SELECT user_id
        FROM user_roles
        WHERE role_id = ${roleId}::uuid
      )
    `;

    const revokedSessions = await transaction.$executeRaw`
      UPDATE sessions
      SET
        status = 'REVOKED',
        revoked_at = clock_timestamp(),
        revocation_reason = 'SECURITY_POLICY',
        updated_at = clock_timestamp()
      WHERE user_id IN (
        SELECT user_id
        FROM user_roles
        WHERE role_id = ${roleId}::uuid
      )
      AND status = 'ACTIVE'
      AND revoked_at IS NULL
    `;

    return {
      affectedUsers,
      revokedSessions,
    };
  }
}
