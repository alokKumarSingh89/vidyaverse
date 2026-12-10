import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  SessionStatus,
  UserStatus,
  SessionRevocationReason,
} from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { PasswordService } from '../../auth/services/password.service.js';

import { PASSWORD_POLICY } from '../../auth/constants/password-policy.constants.js';

import { isWellFormedPassword } from '../../auth/utils/password-input.util.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { PASSWORD_MANAGEMENT_POLICY } from '../constants/password-management.constants.js';

import type {
  ChangePasswordInput,
  ChangePasswordResult,
} from '../types/password-management.types.js';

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

interface DatabaseTime {
  readonly now: Date;
}

@Injectable()
export class ChangePasswordService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(PasswordService)
    private readonly passwords: PasswordService,
  ) {}

  async changePassword(
    principal: AuthenticatedPrincipal,

    input: ChangePasswordInput,
  ): Promise<ChangePasswordResult> {
    this.validateInput(input);

    const user = await this.prisma.user.findUnique({
      where: {
        id: principal.userId,
      },

      select: {
        id: true,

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
    });

    if (
      !user ||
      user.childProfile !== null ||
      user.status !== UserStatus.ACTIVE ||
      user.emailVerifiedAt === null ||
      !user.credential
    ) {
      throw this.invalidCredentials();
    }

    const credential = user.credential;

    const matches = await this.passwords.verify(
      input.currentPassword,

      credential.passwordHash,
    );

    if (!matches) {
      throw this.invalidCredentials();
    }

    const reused = await this.passwords.verify(
      input.newPassword,

      credential.passwordHash,
    );

    if (reused) {
      throw new BadRequestException(
        PASSWORD_MANAGEMENT_POLICY.passwordReuseMessage,
      );
    }

    const newPasswordHash = await this.passwords.hash(input.newPassword);

    return this.prisma.$transaction(
      (tx) =>
        this.changeWithinTransaction(
          tx,

          principal,

          credential,

          newPasswordHash,
        ),

      {
        maxWait: PASSWORD_MANAGEMENT_POLICY.transactionMaxWaitMs,

        timeout: PASSWORD_MANAGEMENT_POLICY.transactionTimeoutMs,
      },
    );
  }

  private async changeWithinTransaction(
    tx: Prisma.TransactionClient,

    principal: AuthenticatedPrincipal,

    previousCredential: LockedCredential,

    newPasswordHash: string,
  ): Promise<ChangePasswordResult> {
    const users = await tx.$queryRaw<LockedUser[]>`
      SELECT
        id,
        status,
        email_verified_at AS "emailVerifiedAt"
      FROM users
      WHERE id = ${principal.userId}::uuid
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
      throw this.invalidCredentials();
    }

    const credentials = await tx.$queryRaw<LockedCredential[]>`
        SELECT
          id,
          password_hash AS "passwordHash",
          password_changed_at AS "passwordChangedAt"
        FROM credentials
        WHERE user_id = ${principal.userId}::uuid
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
      throw new ConflictException(
        PASSWORD_MANAGEMENT_POLICY.credentialChangedMessage,
      );
    }

    const candidate = await tx.session.findFirst({
      where: {
        id: principal.sessionId,

        userId: principal.userId,
      },

      select: {
        deviceId: true,
      },
    });

    if (!candidate) {
      throw new UnauthorizedException('Invalid or expired session');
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
        AND user_id = ${principal.userId}::uuid
      FOR UPDATE
    `;

    if (!devices[0] || devices[0].revokedAt !== null) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    const sessions = await tx.$queryRaw<
      Array<{
        id: string;

        status: SessionStatus;

        revokedAt: Date | null;

        expiresAt: Date;

        absoluteExpiresAt: Date;
      }>
    >`
      SELECT
        id,
        status,
        revoked_at AS "revokedAt",
        expires_at AS "expiresAt",
        absolute_expires_at AS "absoluteExpiresAt"
      FROM sessions
      WHERE id = ${principal.sessionId}::uuid
        AND user_id = ${principal.userId}::uuid
        AND device_id = ${candidate.deviceId}::uuid
      FOR UPDATE
    `;

    const session = sessions[0];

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
      throw new ConflictException(
        PASSWORD_MANAGEMENT_POLICY.credentialChangedMessage,
      );
    }

    if (
      !session ||
      session.status !== SessionStatus.ACTIVE ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= now.getTime() ||
      session.absoluteExpiresAt.getTime() <= now.getTime()
    ) {
      throw new UnauthorizedException('Invalid or expired session');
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
        userId: principal.userId,

        consumedAt: null,

        revokedAt: null,
      },

      data: {
        revokedAt: now,
      },
    });

    const revoked = await tx.session.updateMany({
      where: {
        userId: principal.userId,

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

      revokedSessions: revoked.count,

      requiresReauthentication: true,
    };
  }

  private validateInput(input: ChangePasswordInput): void {
    if (
      !isWellFormedPassword(input.currentPassword) ||
      !isWellFormedPassword(input.newPassword)
    ) {
      throw new BadRequestException('Invalid password input');
    }

    const currentLength = Array.from(input.currentPassword).length;

    const newLength = Array.from(input.newPassword).length;

    if (
      currentLength === 0 ||
      currentLength > PASSWORD_POLICY.maximumLength ||
      newLength < PASSWORD_POLICY.minimumLength ||
      newLength > PASSWORD_POLICY.maximumLength
    ) {
      throw new BadRequestException('Invalid password length');
    }
  }

  private invalidCredentials(): UnauthorizedException {
    return new UnauthorizedException(
      PASSWORD_MANAGEMENT_POLICY.invalidCredentialsMessage,
    );
  }
}
