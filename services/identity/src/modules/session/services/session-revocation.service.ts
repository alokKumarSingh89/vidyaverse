import { Inject, Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { SessionRevocationReason } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import type {
  DeviceRevocationResult,
  RevokeDeviceInput,
  RevokeSessionInput,
  SessionRevocationResult,
} from '../types/session.types.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface LockedIdentifier {
  id: string;
}

@Injectable()
export class SessionRevocationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async revokeSession(
    input: RevokeSessionInput,
  ): Promise<SessionRevocationResult> {
    this.assertIdentifier(input.userId);
    this.assertIdentifier(input.sessionId);

    return this.prisma.$transaction(async (tx) => {
      const userExists = await this.lockUser(input.userId, tx);

      if (!userExists) {
        return { revokedSessions: 0 };
      }

      const revokedSessions = await tx.$executeRaw`
        UPDATE sessions
        SET
          status = 'REVOKED',
          revoked_at = clock_timestamp(),
          revocation_reason =
            ${SessionRevocationReason.USER_LOGOUT}
              ::"SessionRevocationReason",
          updated_at = clock_timestamp()
        WHERE id = ${input.sessionId}::uuid
          AND user_id = ${input.userId}::uuid
          AND status = 'ACTIVE'
          AND revoked_at IS NULL
      `;

      return { revokedSessions };
    });
  }

  async revokeAllSessions(userId: string): Promise<SessionRevocationResult> {
    this.assertIdentifier(userId);

    return this.prisma.$transaction(async (tx) => {
      const userExists = await this.lockUser(userId, tx);

      if (!userExists) {
        return { revokedSessions: 0 };
      }

      const revokedSessions = await tx.$executeRaw`
        UPDATE sessions
        SET
          status = 'REVOKED',
          revoked_at = clock_timestamp(),
          revocation_reason =
            ${SessionRevocationReason.USER_LOGOUT_ALL}
              ::"SessionRevocationReason",
          updated_at = clock_timestamp()
        WHERE user_id = ${userId}::uuid
          AND status = 'ACTIVE'
          AND revoked_at IS NULL
      `;

      return { revokedSessions };
    });
  }

  async revokeDevice(
    input: RevokeDeviceInput,
  ): Promise<DeviceRevocationResult> {
    this.assertIdentifier(input.userId);
    this.assertIdentifier(input.deviceId);

    return this.prisma.$transaction(async (tx) => {
      const userExists = await this.lockUser(input.userId, tx);

      if (!userExists) {
        return {
          deviceRevoked: false,
          revokedSessions: 0,
        };
      }

      const devices = await tx.$queryRaw<LockedIdentifier[]>`
          SELECT id
          FROM devices
          WHERE id = ${input.deviceId}::uuid
            AND user_id = ${input.userId}::uuid
          FOR UPDATE
        `;

      if (!devices[0]) {
        return {
          deviceRevoked: false,
          revokedSessions: 0,
        };
      }

      const updatedDevices = await tx.$executeRaw`
        UPDATE devices
        SET
          revoked_at = clock_timestamp(),
          updated_at = clock_timestamp()
        WHERE id = ${input.deviceId}::uuid
          AND user_id = ${input.userId}::uuid
          AND revoked_at IS NULL
      `;

      const revokedSessions = await tx.$executeRaw`
        UPDATE sessions
        SET
          status = 'REVOKED',
          revoked_at = clock_timestamp(),
          revocation_reason =
            ${SessionRevocationReason.DEVICE_REMOVED}
              ::"SessionRevocationReason",
          updated_at = clock_timestamp()
        WHERE device_id = ${input.deviceId}::uuid
          AND user_id = ${input.userId}::uuid
          AND status = 'ACTIVE'
          AND revoked_at IS NULL
      `;

      return {
        deviceRevoked: updatedDevices > 0,
        revokedSessions,
      };
    });
  }

  private async lockUser(
    userId: string,
    transaction: Prisma.TransactionClient,
  ): Promise<boolean> {
    const users = await transaction.$queryRaw<LockedIdentifier[]>`
        SELECT id
        FROM users
        WHERE id = ${userId}::uuid
        FOR UPDATE
      `;

    return users.length > 0;
  }

  private assertIdentifier(value: string): void {
    if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
      throw new RangeError('Invalid resource identifier');
    }
  }
}
