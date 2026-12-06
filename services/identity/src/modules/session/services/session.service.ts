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
      !UUID_PATTERN.test(input.userId) ||
      !UUID_PATTERN.test(input.sessionId)
    ) {
      return null;
    }

    const now = new Date();

    return this.prisma.session.findFirst({
      where: {
        id: input.sessionId,
        userId: input.userId,

        status: SessionStatus.ACTIVE,

        revokedAt: null,

        expiresAt: {
          gt: now,
        },

        absoluteExpiresAt: {
          gt: now,
        },

        user: {
          status: UserStatus.ACTIVE,
          emailVerifiedAt: {
            not: null,
          },
        },

        device: {
          revokedAt: null,
        },
      },
    });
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

    const now = new Date();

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
      FOR UPDATE
    `;

    const user = users[0];

    if (!user || user.status !== UserStatus.ACTIVE || !user.emailVerifiedAt) {
      throw new UnauthorizedException('Unable to create session');
    }
  }
}
