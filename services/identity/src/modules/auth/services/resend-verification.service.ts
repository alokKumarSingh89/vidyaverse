import { Inject, Injectable } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

import { RateLimitService } from '../../rate-limit/services/rate-limit.service.js';

import { OutboxService } from '../../outbox/services/outbox.service.js';

import { VerificationTokenService } from './verification-token.service.js';

import {
  EMAIL_VERIFICATION_POLICY,
  EMAIL_VERIFICATION_RATE_LIMITS,
  RESEND_VERIFICATION_RESPONSE,
} from '../constants/email-verification.constants.js';

import type { ResendVerificationResponse } from '../constants/email-verification.constants.js';

import type { ResendVerificationDto } from '../dto/resend-verification.dto.js';

interface LockedUser {
  id: string;
}

@Injectable()
export class ResendVerificationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(RateLimitService)
    private readonly rateLimiter: RateLimitService,

    @Inject(VerificationTokenService)
    private readonly verificationTokens: VerificationTokenService,

    @Inject(OutboxService)
    private readonly outbox: OutboxService,
  ) {}

  async resend(
    dto: ResendVerificationDto,
  ): Promise<ResendVerificationResponse> {
    const email = dto.email.trim().toLowerCase();

    const cooldown = await this.rateLimiter.consume(
      EMAIL_VERIFICATION_RATE_LIMITS.COOLDOWN,
      email,
    );

    if (!cooldown.allowed) {
      return RESEND_VERIFICATION_RESPONSE;
    }

    const hourly = await this.rateLimiter.consume(
      EMAIL_VERIFICATION_RATE_LIMITS.HOURLY,
      email,
    );

    if (!hourly.allowed) {
      return RESEND_VERIFICATION_RESPONSE;
    }

    await this.prisma.$transaction(async (transaction) => {
      // Lock the user before modifying verification tokens.
      const users = await transaction.$queryRaw<LockedUser[]>`
            SELECT id
            FROM users
            WHERE email = ${email}
              AND status = 'PENDING_VERIFICATION'
              AND email_verified_at IS NULL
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

      const now = new Date();

      const cooldownStart = new Date(
        now.getTime() - EMAIL_VERIFICATION_POLICY.resendCooldownMs,
      );

      const recentToken = await transaction.verificationToken.findFirst({
        where: {
          userId: user.id,

          createdAt: {
            gte: cooldownStart,
          },
        },

        select: {
          id: true,
        },
      });

      // Database-level protection also covers tokens
      // created by the initial registration request.
      if (recentToken) {
        return;
      }

      const generated = this.verificationTokens.generate();

      await transaction.verificationToken.updateMany({
        where: {
          userId: user.id,

          consumedAt: null,

          revokedAt: null,
        },

        data: {
          revokedAt: now,
        },
      });

      const verificationToken = await transaction.verificationToken.create({
        data: {
          userId: user.id,

          tokenHash: generated.tokenHash,

          expiresAt: generated.expiresAt,
        },

        select: {
          id: true,
        },
      });

      await this.outbox.enqueueEmailVerification(
        transaction,

        {
          userId: user.id,

          verificationTokenId: verificationToken.id,

          rawToken: generated.rawToken,
        },
      );
    });

    return RESEND_VERIFICATION_RESPONSE;
  }
}
