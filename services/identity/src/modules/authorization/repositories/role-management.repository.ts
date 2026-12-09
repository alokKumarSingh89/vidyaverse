import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import type {
  LockedUser,
  LockedSession,
  RoleAuthorizationRecord,
  TransactionAuthorizationSnapshot,
} from '../types/role-management-transaction.types.js';

@Injectable()
export class RoleManagementRepository {
  async lockUsers(
    transaction: Prisma.TransactionClient,

    actorUserId: string,

    targetUserId: string,
  ): Promise<LockedUser[]> {
    return transaction.$queryRaw<LockedUser[]>`
      SELECT
        id,
        status,
        email_verified_at AS "emailVerifiedAt"
      FROM users
      WHERE id IN (
        ${actorUserId}::uuid,
        ${targetUserId}::uuid
      )
      ORDER BY id
      FOR UPDATE
    `;
  }

  async hasActiveSession(
    transaction: Prisma.TransactionClient,

    userId: string,

    sessionId: string,
  ): Promise<boolean> {
    const devices = await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT device.id
      FROM devices AS device
      INNER JOIN sessions AS session
        ON session.device_id = device.id
        AND session.user_id = device.user_id
      WHERE session.id = ${sessionId}::uuid
        AND session.user_id = ${userId}::uuid
        AND device.revoked_at IS NULL
      FOR UPDATE OF device
    `;

    if (devices.length !== 1) {
      return false;
    }

    const sessions = await transaction.$queryRaw<LockedSession[]>`
        SELECT session.id
        FROM sessions AS session
        WHERE session.id = ${sessionId}::uuid
          AND session.user_id = ${userId}::uuid
          AND session.device_id = ${devices[0].id}::uuid
          AND session.status = 'ACTIVE'
          AND session.revoked_at IS NULL
          AND session.expires_at > clock_timestamp()
          AND session.absolute_expires_at > clock_timestamp()
        FOR UPDATE OF session
      `;

    return sessions.length === 1;
  }

  async resolveAuthorization(
    transaction: Prisma.TransactionClient,

    userId: string,
  ): Promise<TransactionAuthorizationSnapshot> {
    const records = await transaction.$queryRaw<RoleAuthorizationRecord[]>`
        SELECT
          role.code AS "roleCode",
          permission.code AS "permissionCode"
        FROM user_roles AS assignment
        INNER JOIN roles AS role
          ON role.id = assignment.role_id
        LEFT JOIN role_permissions AS rp
          ON rp.role_id = role.id
        LEFT JOIN permissions AS permission
          ON permission.id = rp.permission_id
        WHERE assignment.user_id = ${userId}::uuid
      `;

    const roles = new Set<RoleCode>();

    const permissions = new Set<string>();

    for (const record of records) {
      roles.add(record.roleCode);

      if (record.permissionCode !== null) {
        permissions.add(record.permissionCode);
      }
    }

    return Object.freeze({
      roles: Object.freeze([...roles].sort()),

      permissions: Object.freeze([...permissions].sort()),
    });
  }

  async findRole(
    transaction: Prisma.TransactionClient,

    code: RoleCode,
  ) {
    return transaction.role.findUnique({
      where: {
        code,
      },

      select: {
        id: true,

        code: true,

        permissions: {
          select: {
            permission: {
              select: {
                code: true,
              },
            },
          },
        },
      },
    });
  }

  async listUserRoles(
    transaction: Prisma.TransactionClient,

    userId: string,
  ) {
    const assignments = await transaction.userRole.findMany({
      where: {
        userId,
      },

      select: {
        assignedAt: true,

        role: {
          select: {
            code: true,

            name: true,
          },
        },
      },
    });

    return assignments
      .map((assignment) => ({
        code: assignment.role.code,

        name: assignment.role.name,

        assignedAt: assignment.assignedAt,
      }))
      .sort((first, second) => first.code.localeCompare(second.code));
  }

  async assignRole(
    transaction: Prisma.TransactionClient,

    userId: string,

    roleId: string,
  ): Promise<boolean> {
    const result = await transaction.userRole.createMany({
      data: [
        {
          userId,

          roleId,
        },
      ],

      skipDuplicates: true,
    });

    return result.count === 1;
  }

  async revokeRole(
    transaction: Prisma.TransactionClient,

    userId: string,

    roleId: string,
  ): Promise<boolean> {
    const result = await transaction.userRole.deleteMany({
      where: {
        userId,

        roleId,
      },
    });

    return result.count === 1;
  }

  async countOtherActiveSuperAdministrators(
    transaction: Prisma.TransactionClient,

    excludedUserId: string,
  ): Promise<number> {
    return transaction.userRole.count({
      where: {
        userId: {
          not: excludedUserId,
        },

        role: {
          code: RoleCode.SUPER_ADMIN,
        },

        user: {
          status: UserStatus.ACTIVE,

          emailVerifiedAt: {
            not: null,
          },

          credential: {
            isNot: null,
          },
        },
      },
    });
  }

  async hasCredential(
    transaction: Prisma.TransactionClient,

    userId: string,
  ): Promise<boolean> {
    const credential = await transaction.credential.findUnique({
      where: {
        userId,
      },

      select: {
        id: true,
      },
    });

    return credential !== null;
  }
}
