import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';

import type { Prisma, Session } from '../../../generated/prisma/client.js';

import { SessionStatus, UserStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import type { RenewSessionInput } from '../types/session.types.js';

import {
  calculateRenewedExpiration,
  isSessionExpired,
} from '../utils/session-expiration.util.js';

interface LockedUser {
  id: string;
  status: UserStatus;
  emailVerifiedAt: Date | null;
}

interface LockedDevice {
  id: string;
  revokedAt: Date | null;
}

interface LockedSession {
  id: string;
  status: SessionStatus;
  revokedAt: Date | null;
  lastActivityAt: Date;
  expiresAt: Date;
  absoluteExpiresAt: Date;
}

interface DatabaseTime {
  now: Date;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class SessionRenewalService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async renewSession(
    input: RenewSessionInput,
    transaction?: Prisma.TransactionClient,
  ): Promise<Session> {
    this.assertValidInput(input);

    if (transaction) {
      return this.renewWithinTransaction(input, transaction);
    }

    return this.prisma.$transaction(async (tx) => {
      return this.renewWithinTransaction(input, tx);
    });
  }

  private async renewWithinTransaction(
    input: RenewSessionInput,
    tx: Prisma.TransactionClient,
  ): Promise<Session> {
    await this.lockEligibleUser(input.userId, tx);

    const candidate = await tx.session.findFirst({
      where: {
        id: input.sessionId,
        userId: input.userId,
      },
      select: {
        deviceId: true,
      },
    });

    if (!candidate) {
      throw this.invalidSession();
    }

    const devices = await tx.$queryRaw<LockedDevice[]>`
      SELECT
        id,
        revoked_at AS "revokedAt"
      FROM devices
      WHERE id = ${candidate.deviceId}::uuid
        AND user_id = ${input.userId}::uuid
      FOR UPDATE
    `;

    const device = devices[0];

    if (!device || device.revokedAt !== null) {
      throw this.invalidSession();
    }

    const sessions = await tx.$queryRaw<LockedSession[]>`
        SELECT
          id,
          status,
          revoked_at AS "revokedAt",
          last_activity_at AS "lastActivityAt",
          expires_at AS "expiresAt",
          absolute_expires_at AS "absoluteExpiresAt"
        FROM sessions
        WHERE id = ${input.sessionId}::uuid
          AND user_id = ${input.userId}::uuid
          AND device_id = ${device.id}::uuid
        FOR UPDATE
      `;

    const session = sessions[0];

    if (
      !session ||
      session.status !== SessionStatus.ACTIVE ||
      session.revokedAt !== null
    ) {
      throw this.invalidSession();
    }

    const rows = await tx.$queryRaw<DatabaseTime[]>`
      SELECT clock_timestamp() AS now
    `;

    const now = rows[0]?.now;

    if (!now) {
      throw new Error('Unable to determine database time');
    }

    // Prevent resurrection of an expired session.
    if (isSessionExpired(session, now)) {
      throw this.invalidSession();
    }

    // Fail closed if the database clock has moved
    // backwards relative to recorded activity.
    if (now.getTime() < session.lastActivityAt.getTime()) {
      throw new Error('Session clock consistency violation');
    }

    const calculatedExpiration = calculateRenewedExpiration(session, now);

    // Never shorten a valid session during renewal.
    // The absolute expiration remains the hard limit.
    const expiresAt = new Date(
      Math.min(
        Math.max(session.expiresAt.getTime(), calculatedExpiration.getTime()),
        session.absoluteExpiresAt.getTime(),
      ),
    );

    return tx.session.update({
      where: {
        id: session.id,
      },
      data: {
        lastActivityAt: now,
        expiresAt,
      },
    });
  }

  private async lockEligibleUser(
    userId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const users = await tx.$queryRaw<LockedUser[]>`
      SELECT
        id,
        status,
        email_verified_at AS "emailVerifiedAt"
      FROM users
      WHERE id = ${userId}::uuid
      FOR UPDATE
    `;

    const user = users[0];

    if (
      !user ||
      user.status !== UserStatus.ACTIVE ||
      user.emailVerifiedAt === null
    ) {
      throw this.invalidSession();
    }
  }

  private assertValidInput(input: RenewSessionInput): void {
    if (
      typeof input.userId !== 'string' ||
      typeof input.sessionId !== 'string' ||
      !UUID_PATTERN.test(input.userId) ||
      !UUID_PATTERN.test(input.sessionId)
    ) {
      throw this.invalidSession();
    }
  }

  private invalidSession(): UnauthorizedException {
    return new UnauthorizedException('Invalid or expired session');
  }
}
