import { Inject, Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  SessionRevocationReason,
  SessionStatus,
} from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import type {
  BulkSessionRevocationResult,
  DeviceRevocationResult,
  RevokeDeviceInput,
  RevokeSessionInput,
  SessionRevocationResult,
} from '../types/session-revocation.types.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
        return { revoked: false };
      }

      const now = await this.getDatabaseTime(tx);

      const result = await tx.session.updateMany({
        where: {
          id: input.sessionId,
          userId: input.userId,
          status: SessionStatus.ACTIVE,
          revokedAt: null,
        },
        data: {
          status: SessionStatus.REVOKED,
          revokedAt: now,
          revocationReason: SessionRevocationReason.USER_LOGOUT,
        },
      });

      return {
        revoked: result.count === 1,
      };
    });
  }

  async revokeAllSessions(
    userId: string,
  ): Promise<BulkSessionRevocationResult> {
    this.assertIdentifier(userId);

    return this.prisma.$transaction(async (tx) => {
      const userExists = await this.lockUser(userId, tx);

      if (!userExists) {
        return { revokedSessions: 0 };
      }

      const now = await this.getDatabaseTime(tx);

      const result = await tx.session.updateMany({
        where: {
          userId,
          status: SessionStatus.ACTIVE,
          revokedAt: null,
        },
        data: {
          status: SessionStatus.REVOKED,
          revokedAt: now,
          revocationReason: SessionRevocationReason.USER_LOGOUT_ALL,
        },
      });

      return {
        revokedSessions: result.count,
      };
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

      const devices = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id
        FROM devices
        WHERE id = ${input.deviceId}::uuid
          AND user_id = ${input.userId}::uuid
        FOR UPDATE
      `;

      if (devices.length === 0) {
        return {
          deviceRevoked: false,
          revokedSessions: 0,
        };
      }

      const now = await this.getDatabaseTime(tx);

      const deviceResult = await tx.device.updateMany({
        where: {
          id: input.deviceId,
          userId: input.userId,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });

      const sessionResult = await tx.session.updateMany({
        where: {
          userId: input.userId,
          deviceId: input.deviceId,
          status: SessionStatus.ACTIVE,
          revokedAt: null,
        },
        data: {
          status: SessionStatus.REVOKED,
          revokedAt: now,
          revocationReason: SessionRevocationReason.DEVICE_REMOVED,
        },
      });

      return {
        deviceRevoked: deviceResult.count === 1,
        revokedSessions: sessionResult.count,
      };
    });
  }

  private assertIdentifier(value: string): void {
    if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
      throw new RangeError('Invalid identifier');
    }
  }

  private async lockUser(
    userId: string,
    transaction: Prisma.TransactionClient,
  ): Promise<boolean> {
    const users = await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM users
      WHERE id = ${userId}::uuid
      FOR UPDATE
    `;

    return users.length === 1;
  }

  private async getDatabaseTime(
    transaction: Prisma.TransactionClient,
  ): Promise<Date> {
    const rows = await transaction.$queryRaw<Array<{ now: Date }>>`
      SELECT clock_timestamp() AS now
    `;

    const row = rows[0];

    if (!row) {
      throw new Error('Unable to obtain database timestamp');
    }

    return row.now;
  }
}
