import { Injectable } from '@nestjs/common';

import type {
  Prisma,
  RefreshToken,
  RefreshTokenFamily,
  Session,
} from '../../../generated/prisma/client.js';

import {
  RefreshTokenFamilyStatus,
  RefreshTokenRevocationReason,
  SessionRevocationReason,
  SessionStatus,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import type {
  CreateRefreshTokenRecordInput,
  LockedRefreshTokenContext,
  RefreshTokenLocator,
} from '../types/refresh-token-transaction.types.js';

type Transaction = Prisma.TransactionClient;

interface LockedSessionContext {
  readonly session: Session;
  readonly eligible: boolean;
  readonly now: Date;
}

@Injectable()
export class RefreshTokenRepository {
  async getDatabaseTime(tx: Transaction): Promise<Date> {
    const rows = await tx.$queryRaw<Array<{ now: Date }>>`
      SELECT
        date_trunc(
          'milliseconds',
          clock_timestamp()
        ) AS "now"
    `;

    const now = rows[0]?.now;

    if (!(now instanceof Date)) {
      throw new Error('Unable to obtain database time');
    }

    return now;
  }

  async findTokenLocator(
    tx: Transaction,
    tokenHash: string,
  ): Promise<RefreshTokenLocator | null> {
    const token = await tx.refreshToken.findUnique({
      where: {
        tokenHash,
      },

      select: {
        id: true,

        familyId: true,

        family: {
          select: {
            session: {
              select: {
                id: true,
                userId: true,
                deviceId: true,
              },
            },
          },
        },
      },
    });

    if (!token) {
      return null;
    }

    return {
      tokenId: token.id,

      familyId: token.familyId,

      sessionId: token.family.session.id,

      userId: token.family.session.userId,

      deviceId: token.family.session.deviceId,
    };
  }

  async lockSessionContext(
    tx: Transaction,

    userId: string,

    sessionId: string,
  ): Promise<LockedSessionContext | null> {
    // Lock order: user -> device -> session.

    const users = await tx.$queryRaw<
      Array<{
        id: string;
        status: UserStatus;
        emailVerifiedAt: Date | null;
      }>
    >`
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

    if (!user) {
      return null;
    }

    const candidate = await tx.session.findFirst({
      where: {
        id: sessionId,
        userId,
      },

      select: {
        deviceId: true,
      },
    });

    if (!candidate) {
      return null;
    }

    const devices = await tx.$queryRaw<
      Array<{
        id: string;
        revokedAt: Date | null;
      }>
    >`
      SELECT
        id,
        revoked_at AS "revokedAt"
      FROM devices
      WHERE id = ${candidate.deviceId}::uuid
        AND user_id = ${userId}::uuid
      FOR UPDATE
    `;

    const device = devices[0];

    if (!device) {
      return null;
    }

    const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id
        FROM sessions
        WHERE id = ${sessionId}::uuid
          AND user_id = ${userId}::uuid
          AND device_id = ${device.id}::uuid
        FOR UPDATE
      `;

    if (lockedSessions.length !== 1) {
      return null;
    }

    const session = await tx.session.findUnique({
      where: {
        id: sessionId,
      },
    });

    if (!session) {
      return null;
    }

    const now = await this.getDatabaseTime(tx);

    const eligible =
      user.status === UserStatus.ACTIVE &&
      user.emailVerifiedAt !== null &&
      device.revokedAt === null &&
      session.status === SessionStatus.ACTIVE &&
      session.revokedAt === null &&
      session.expiresAt.getTime() > now.getTime() &&
      session.absoluteExpiresAt.getTime() > now.getTime();

    return {
      session,
      eligible,
      now,
    };
  }

  async lockTokenContext(
    tx: Transaction,

    locator: RefreshTokenLocator,
  ): Promise<LockedRefreshTokenContext | null> {
    const context = await this.lockSessionContext(
      tx,
      locator.userId,
      locator.sessionId,
    );

    if (!context || context.session.deviceId !== locator.deviceId) {
      return null;
    }

    // Continue lock order: family -> token.

    const lockedFamilies = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id
        FROM refresh_token_families
        WHERE id = ${locator.familyId}::uuid
          AND session_id = ${locator.sessionId}::uuid
        FOR UPDATE
      `;

    if (lockedFamilies.length !== 1) {
      return null;
    }

    const lockedTokens = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id
        FROM refresh_tokens
        WHERE id = ${locator.tokenId}::uuid
          AND family_id = ${locator.familyId}::uuid
        FOR UPDATE
      `;

    if (lockedTokens.length !== 1) {
      return null;
    }

    const family = await tx.refreshTokenFamily.findUnique({
      where: {
        id: locator.familyId,
      },
    });

    const token = await tx.refreshToken.findUnique({
      where: {
        id: locator.tokenId,
      },
    });

    if (!family || !token) {
      return null;
    }

    const now = await this.getDatabaseTime(tx);

    return {
      token,

      family,

      session: context.session,

      now,

      eligible:
        context.eligible &&
        context.session.expiresAt.getTime() > now.getTime() &&
        context.session.absoluteExpiresAt.getTime() > now.getTime(),
    };
  }

  async createFamily(
    tx: Transaction,

    input: {
      readonly sessionId: string;
      readonly expiresAt: Date;
      readonly now: Date;
    },
  ): Promise<RefreshTokenFamily> {
    return tx.refreshTokenFamily.create({
      data: {
        sessionId: input.sessionId,

        status: RefreshTokenFamilyStatus.ACTIVE,

        expiresAt: input.expiresAt,

        createdAt: input.now,

        updatedAt: input.now,
      },
    });
  }

  async findFamilyBySessionId(
    tx: Transaction,

    sessionId: string,
  ): Promise<RefreshTokenFamily | null> {
    return tx.refreshTokenFamily.findUnique({
      where: {
        sessionId,
      },
    });
  }

  async createToken(
    tx: Transaction,

    input: CreateRefreshTokenRecordInput,
  ): Promise<RefreshToken> {
    return tx.refreshToken.create({
      data: {
        familyId: input.familyId,

        tokenHash: input.tokenHash,

        generation: input.generation,

        issuedAt: input.issuedAt,

        expiresAt: input.expiresAt,

        createdAt: input.issuedAt,
      },
    });
  }

  async consumeToken(
    tx: Transaction,

    tokenId: string,

    now: Date,
  ): Promise<boolean> {
    const result = await tx.refreshToken.updateMany({
      where: {
        id: tokenId,

        consumedAt: null,

        revokedAt: null,

        expiresAt: {
          gt: now,
        },

        issuedAt: {
          lte: now,
        },
      },

      data: {
        consumedAt: now,
      },
    });

    return result.count === 1;
  }

  async compromiseFamily(
    tx: Transaction,

    familyId: string,

    sessionId: string,

    now: Date,
  ): Promise<void> {
    const result = await tx.refreshTokenFamily.updateMany({
      where: {
        id: familyId,

        sessionId,

        status: RefreshTokenFamilyStatus.ACTIVE,
      },

      data: {
        status: RefreshTokenFamilyStatus.COMPROMISED,

        revokedAt: now,

        compromisedAt: now,

        revocationReason: RefreshTokenRevocationReason.TOKEN_REUSE,

        updatedAt: now,
      },
    });

    if (result.count !== 1) {
      throw new Error('Refresh token family state conflict');
    }

    await tx.refreshToken.updateMany({
      where: {
        familyId,

        consumedAt: null,

        revokedAt: null,
      },

      data: {
        revokedAt: now,
      },
    });

    await tx.session.updateMany({
      where: {
        id: sessionId,

        status: SessionStatus.ACTIVE,

        revokedAt: null,
      },

      data: {
        status: SessionStatus.REVOKED,

        revokedAt: now,

        revocationReason: SessionRevocationReason.REFRESH_TOKEN_REUSE,

        updatedAt: now,
      },
    });
  }
}
