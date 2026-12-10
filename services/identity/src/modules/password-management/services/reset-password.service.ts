import { BadRequestException, Inject, Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  SessionRevocationReason,
  SessionStatus,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { PasswordService } from '../../auth/services/password.service.js';

import { PASSWORD_POLICY } from '../../auth/constants/password-policy.constants.js';

import { isWellFormedPassword } from '../../auth/utils/password-input.util.js';

import { PASSWORD_RESET_POLICY } from '../constants/password-reset.constants.js';

import { PasswordResetTokenService } from './password-reset-token.service.js';

import type {
  ResetPasswordInput,
  ResetPasswordResult,
} from '../types/password-reset.types.js';

interface LockedUser {
  readonly id: string;

  readonly status: UserStatus;

  readonly emailVerifiedAt: Date | null;
}

interface LockedCredential {
  readonly id: string;

  readonly passwordHash: string;

  readonly passwordChangedAt: Date;
}

interface LockedResetToken {
  readonly id: string;

  readonly userId: string;

  readonly tokenHash: string;

  readonly passwordChangedAt: Date;

  readonly expiresAt: Date;

  readonly createdAt: Date;

  readonly consumedAt: Date | null;

  readonly revokedAt: Date | null;
}

interface DatabaseTime {
  readonly now: Date;
}

@Injectable()
export class ResetPasswordService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(PasswordService)
    private readonly passwords: PasswordService,

    @Inject(PasswordResetTokenService)
    private readonly tokens: PasswordResetTokenService,
  ) {}

  async resetPassword(input: ResetPasswordInput): Promise<ResetPasswordResult> {
    this.validatePassword(input.newPassword);

    if (!this.tokens.isValid(input.token)) {
      throw this.invalidToken();
    }

    const tokenHash = this.tokens.hash(input.token);

    const candidate = await this.prisma.passwordResetToken.findUnique({
      where: {
        tokenHash,
      },

      include: {
        user: {
          select: {
            childProfile: {
              select: {
                userId: true,
              },
            },

            status: true,

            emailVerifiedAt: true,

            credential: {
              select: {
                id: true,

                passwordHash: true,

                passwordChangedAt: true,
              },
            },
          },
        },
      },
    });

    if (
      !candidate ||
      candidate.consumedAt !== null ||
      candidate.revokedAt !== null ||
      candidate.expiresAt.getTime() <= Date.now() ||
      candidate.user.childProfile !== null ||
      candidate.user.status !== UserStatus.ACTIVE ||
      candidate.user.emailVerifiedAt === null ||
      !candidate.user.credential ||
      candidate.passwordChangedAt.getTime() !==
        candidate.user.credential.passwordChangedAt.getTime()
    ) {
      throw this.invalidToken();
    }

    const credential = candidate.user.credential;

    const reused = await this.passwords.verify(
      input.newPassword,

      credential.passwordHash,
    );

    if (reused) {
      throw new BadRequestException(
        'New password must be different from current password',
      );
    }

    const newPasswordHash = await this.passwords.hash(input.newPassword);

    return this.prisma.$transaction(
      (tx) =>
        this.resetWithinTransaction(
          tx,

          candidate.userId,

          candidate.id,

          tokenHash,

          credential,

          newPasswordHash,
        ),

      {
        maxWait: PASSWORD_RESET_POLICY.transactionMaxWaitMs,

        timeout: PASSWORD_RESET_POLICY.transactionTimeoutMs,
      },
    );
  }

  private async resetWithinTransaction(
    tx: Prisma.TransactionClient,

    userId: string,

    tokenId: string,

    tokenHash: string,

    previousCredential: LockedCredential,

    newPasswordHash: string,
  ): Promise<ResetPasswordResult> {
    const users = await tx.$queryRaw<LockedUser[]>`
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

    if (
      !user ||
      user.status !== UserStatus.ACTIVE ||
      user.emailVerifiedAt === null
    ) {
      throw this.invalidToken();
    }

    const credentials = await tx.$queryRaw<LockedCredential[]>`
        SELECT
          id,
          password_hash AS "passwordHash",
          password_changed_at AS "passwordChangedAt"
        FROM credentials
        WHERE user_id = ${userId}::uuid
        FOR UPDATE
      `;

    const credential = credentials[0];

    if (
      !credential ||
      credential.id !== previousCredential.id ||
      credential.passwordHash !== previousCredential.passwordHash ||
      credential.passwordChangedAt.getTime() !==
        previousCredential.passwordChangedAt.getTime()
    ) {
      throw this.invalidToken();
    }

    const records = await tx.$queryRaw<LockedResetToken[]>`
        SELECT
          id,
          user_id AS "userId",
          token_hash AS "tokenHash",
          password_changed_at AS "passwordChangedAt",
          expires_at AS "expiresAt",
          created_at AS "createdAt",
          consumed_at AS "consumedAt",
          revoked_at AS "revokedAt"
        FROM password_reset_tokens
        WHERE id = ${tokenId}::uuid
          AND user_id = ${userId}::uuid
        FOR UPDATE
      `;

    const record = records[0];

    const rows = await tx.$queryRaw<DatabaseTime[]>`
        SELECT
          date_trunc(
            'milliseconds',
            clock_timestamp()
          ) AS now
      `;

    const now = rows[0]?.now;

    if (!now || !Number.isFinite(now.getTime())) {
      throw new Error('Unable to determine database time');
    }

    if (now.getTime() < credential.passwordChangedAt.getTime()) {
      throw this.invalidToken();
    }

    if (
      !record ||
      record.tokenHash !== tokenHash ||
      record.consumedAt !== null ||
      record.revokedAt !== null ||
      record.createdAt.getTime() > now.getTime() ||
      record.expiresAt.getTime() <= now.getTime() ||
      record.passwordChangedAt.getTime() !==
        credential.passwordChangedAt.getTime()
    ) {
      throw this.invalidToken();
    }

    const consumed = await tx.passwordResetToken.updateMany({
      where: {
        id: record.id,

        userId,

        tokenHash,

        consumedAt: null,

        revokedAt: null,

        expiresAt: {
          gt: now,
        },
      },

      data: {
        consumedAt: now,
      },
    });

    if (consumed.count !== 1) {
      throw this.invalidToken();
    }

    await tx.credential.update({
      where: {
        id: credential.id,
      },

      data: {
        passwordHash: newPasswordHash,

        passwordChangedAt: now,
      },
    });

    await tx.passwordResetToken.updateMany({
      where: {
        userId,

        consumedAt: null,

        revokedAt: null,
      },

      data: {
        revokedAt: now,
      },
    });

    await tx.session.updateMany({
      where: {
        userId,

        status: SessionStatus.ACTIVE,
      },

      data: {
        status: SessionStatus.REVOKED,

        revokedAt: now,

        revocationReason: SessionRevocationReason.PASSWORD_CHANGED,
      },
    });

    return {
      success: true,

      requiresReauthentication: true,
    };
  }

  private validatePassword(password: string): void {
    if (!isWellFormedPassword(password)) {
      throw new BadRequestException('Invalid password input');
    }

    const length = Array.from(password).length;

    if (
      length < PASSWORD_POLICY.minimumLength ||
      length > PASSWORD_POLICY.maximumLength
    ) {
      throw new BadRequestException('Invalid password length');
    }
  }

  private invalidToken(): BadRequestException {
    return new BadRequestException(PASSWORD_RESET_POLICY.invalidTokenMessage);
  }
}
