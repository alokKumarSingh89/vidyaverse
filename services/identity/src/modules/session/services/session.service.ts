import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';

import type { Prisma, Session } from '../../../generated/prisma/client.js';

import { SessionStatus, UserStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import type {
  CreatedSession,
  CreateSessionInput,
  ValidateSessionInput,
} from '../types/session.types.js';

import { normalizeDeviceInput } from '../utils/device-metadata.util.js';

import { createSessionExpiration } from '../utils/session-expiration.util.js';

import { DeviceService } from './device.service.js';

interface LockedUser {
  id: string;
  status: UserStatus;
  emailVerifiedAt: Date | null;
}

interface DatabaseTime {
  now: Date;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class SessionService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(DeviceService)
    private readonly devices: DeviceService,
  ) {}

  async createSession(
    input: CreateSessionInput,
    transaction?: Prisma.TransactionClient,
  ): Promise<CreatedSession> {
    const normalized = normalizeDeviceInput(input);

    if (transaction) {
      return this.createWithinTransaction(
        input,
        normalized.userId,
        transaction,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      return this.createWithinTransaction(input, normalized.userId, tx);
    });
  }

  async findActiveSession(
    input: ValidateSessionInput,
  ): Promise<Session | null> {
    if (
      typeof input.userId !== 'string' ||
      typeof input.sessionId !== 'string' ||
      !UUID_PATTERN.test(input.userId) ||
      !UUID_PATTERN.test(input.sessionId)
    ) {
      return null;
    }

    const sessions = await this.prisma.$queryRaw<Session[]>`
      SELECT
        s.id,
        s.user_id AS "userId",
        s.device_id AS "deviceId",
        s.status,
        s.authenticated_at AS "authenticatedAt",
        s.last_activity_at AS "lastActivityAt",
        s.expires_at AS "expiresAt",
        s.absolute_expires_at AS "absoluteExpiresAt",
        s.revoked_at AS "revokedAt",
        s.revocation_reason AS "revocationReason",
        s.created_at AS "createdAt",
        s.updated_at AS "updatedAt"
      FROM sessions s
      INNER JOIN users u
        ON u.id = s.user_id
      INNER JOIN devices d
        ON d.id = s.device_id
        AND d.user_id = s.user_id
      WHERE s.id = ${input.sessionId}::uuid
        AND s.user_id = ${input.userId}::uuid
        AND s.status = 'ACTIVE'
        AND s.revoked_at IS NULL
        AND s.expires_at > statement_timestamp()
        AND s.absolute_expires_at > statement_timestamp()
        AND u.status = 'ACTIVE'
        AND NOT EXISTS (
          SELECT 1
          FROM child_profiles cp
          WHERE cp.user_id = u.id
        )
        AND u.email_verified_at IS NOT NULL
        AND d.revoked_at IS NULL
      LIMIT 1
    `;

    return sessions[0] ?? null;
  }

  async requireActiveSession(input: ValidateSessionInput): Promise<Session> {
    const session = await this.findActiveSession(input);

    if (!session) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    return session;
  }

  private async createWithinTransaction(
    input: CreateSessionInput,
    userId: string,
    transaction: Prisma.TransactionClient,
  ): Promise<CreatedSession> {
    await this.lockEligibleUser(userId, transaction);

    const device = await this.devices.registerOrRecognize(input, transaction);

    const rows = await transaction.$queryRaw<DatabaseTime[]>`
        SELECT clock_timestamp() AS now
      `;

    const now = rows[0]?.now;

    if (!now) {
      throw new Error('Unable to determine database time');
    }

    const expiration = createSessionExpiration(now);

    const session = await transaction.session.create({
      data: {
        userId,
        deviceId: device.id,
        status: SessionStatus.ACTIVE,
        authenticatedAt: now,
        lastActivityAt: now,
        ...expiration,
      },
    });

    return {
      device,
      session,
    };
  }

  private async lockEligibleUser(
    userId: string,
    transaction: Prisma.TransactionClient,
  ): Promise<void> {
    const users = await transaction.$queryRaw<LockedUser[]>`
        SELECT
          id,
          status,
          email_verified_at AS "emailVerifiedAt"
        FROM users
        WHERE id = ${userId}::uuid
          AND NOT EXISTS (
            SELECT 1
            FROM child_profiles cp
            WHERE cp.user_id = users.id
          )
        FOR UPDATE
      `;

    const user = users[0];

    if (!user || user.status !== UserStatus.ACTIVE || !user.emailVerifiedAt) {
      throw new UnauthorizedException('Unable to create session');
    }
  }
}
