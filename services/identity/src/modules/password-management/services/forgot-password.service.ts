import { Inject, Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { PrismaService } from '../../database/prisma.service.js';

import { RateLimitService } from '../../rate-limit/services/rate-limit.service.js';

import { OutboxService } from '../../outbox/services/outbox.service.js';

import { PasswordResetTokenService } from './password-reset-token.service.js';

import { PASSWORD_RESET_POLICY } from '../constants/password-reset.constants.js';

import { PASSWORD_RESET_RATE_LIMITS } from '../constants/password-reset-rate-limit.constants.js';

import type {
  ForgotPasswordInput,
  ForgotPasswordResult,
} from '../types/password-reset.types.js';

interface LockedUser {
  readonly id: string;
}

interface LockedCredential {
  readonly id: string;

  readonly passwordChangedAt: Date;
}

interface DatabaseTime {
  readonly now: Date;
}

const GENERIC_RESPONSE: ForgotPasswordResult = Object.freeze({
  message: PASSWORD_RESET_POLICY.genericResponseMessage,
});

@Injectable()
export class ForgotPasswordService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(RateLimitService)
    private readonly rateLimiter: RateLimitService,

    @Inject(PasswordResetTokenService)
    private readonly tokens: PasswordResetTokenService,

    @Inject(OutboxService)
    private readonly outbox: OutboxService,
  ) {}

  async forgotPassword(
    input: ForgotPasswordInput,
  ): Promise<ForgotPasswordResult> {
    const email = input.email.trim().toLowerCase();

    const cooldown = await this.rateLimiter.consume(
      PASSWORD_RESET_RATE_LIMITS.COOLDOWN,

      email,
    );

    if (!cooldown.allowed) {
      return GENERIC_RESPONSE;
    }

    const hourly = await this.rateLimiter.consume(
      PASSWORD_RESET_RATE_LIMITS.HOURLY,

      email,
    );

    if (!hourly.allowed) {
      return GENERIC_RESPONSE;
    }

    await this.prisma.$transaction(
      (tx) =>
        this.issueWithinTransaction(
          tx,

          email,
        ),

      {
        maxWait: PASSWORD_RESET_POLICY.transactionMaxWaitMs,

        timeout: PASSWORD_RESET_POLICY.transactionTimeoutMs,
      },
    );

    return GENERIC_RESPONSE;
  }

  private async issueWithinTransaction(
    tx: Prisma.TransactionClient,

    email: string,
  ): Promise<void> {
    const users = await tx.$queryRaw<LockedUser[]>`
        SELECT id
        FROM users
        WHERE email = ${email}
          AND status = 'ACTIVE'
          AND email_verified_at IS NOT NULL
          AND NOT EXISTS (
            SELECT 1
            FROM child_profiles cp
            WHERE cp.user_id = users.id
          )
        FOR UPDATE
      `;

    const user = users[0];

    if (!user) {
      return;
    }

    const credentials = await tx.$queryRaw<LockedCredential[]>`
        SELECT
          id,
          password_changed_at AS "passwordChangedAt"
        FROM credentials
        WHERE user_id = ${user.id}::uuid
        FOR UPDATE
      `;

    const credential = credentials[0];

    if (!credential) {
      return;
    }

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
      throw new Error('Database clock precedes credential timestamp');
    }

    const existing = await tx.passwordResetToken.findFirst({
      where: {
        userId: user.id,

        consumedAt: null,

        revokedAt: null,

        expiresAt: {
          gt: now,
        },

        passwordChangedAt: credential.passwordChangedAt,
      },

      select: {
        id: true,
      },
    });

    if (existing) {
      return;
    }

    const recentToken = await tx.passwordResetToken.findFirst({
      where: {
        userId: user.id,

        createdAt: {
          gt: new Date(now.getTime() - PASSWORD_RESET_POLICY.requestCooldownMs),
        },
      },

      select: {
        id: true,
      },
    });

    if (recentToken) {
      return;
    }

    const hourlyCount = await tx.passwordResetToken.count({
      where: {
        userId: user.id,

        createdAt: {
          gt: new Date(
            now.getTime() - PASSWORD_RESET_POLICY.accountRequestWindowMs,
          ),
        },
      },
    });

    if (hourlyCount >= PASSWORD_RESET_POLICY.accountRequestLimit) {
      return;
    }

    const generated = this.tokens.generate();

    const expiresAt = this.tokens.calculateExpiration({
      now,
    });

    await tx.passwordResetToken.updateMany({
      where: {
        userId: user.id,

        consumedAt: null,

        revokedAt: null,

        OR: [
          {
            expiresAt: {
              lte: now,
            },
          },

          {
            passwordChangedAt: {
              not: credential.passwordChangedAt,
            },
          },
        ],
      },

      data: {
        revokedAt: now,
      },
    });

    const record = await tx.passwordResetToken.create({
      data: {
        userId: user.id,

        tokenHash: generated.tokenHash,

        passwordChangedAt: credential.passwordChangedAt,

        createdAt: now,

        expiresAt,
      },

      select: {
        id: true,
      },
    });

    await this.outbox.enqueuePasswordReset(
      tx,

      {
        userId: user.id,

        passwordResetTokenId: record.id,

        rawToken: generated.token,
      },
    );
  }
}
