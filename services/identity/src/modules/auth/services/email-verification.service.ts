import {
  BadRequestException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

import { RegistrationAccountType } from '../dto/register.dto.js';

import type { VerifyEmailDto } from '../dto/verify-email.dto.js';

import { PasswordService } from './password.service.js';

import { VerificationTokenService } from './verification-token.service.js';

export interface EmailVerificationResponse {
  status: 'VERIFIED';
}

interface LockedUser {
  id: string;
}

@Injectable()
export class EmailVerificationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(VerificationTokenService)
    private readonly tokens: VerificationTokenService,

    @Inject(PasswordService)
    private readonly passwords: PasswordService,
  ) {}

  private invalidToken(): BadRequestException {
    return new BadRequestException('Verification link is invalid or expired');
  }

  async verify(dto: VerifyEmailDto): Promise<EmailVerificationResponse> {
    const tokenHash = this.tokens.hash(dto.token);

    const candidate = await this.prisma.verificationToken.findUnique({
      where: {
        tokenHash,
      },

      select: {
        id: true,

        userId: true,

        consumedAt: true,

        revokedAt: true,

        expiresAt: true,

        user: {
          select: {
            childProfile: {
              select: {
                userId: true,
              },
            },

            status: true,

            emailVerifiedAt: true,
          },
        },
      },
    });

    if (
      !candidate ||
      candidate.consumedAt ||
      candidate.revokedAt ||
      candidate.expiresAt <= new Date() ||
      candidate.user.childProfile !== null ||
      candidate.user.status !== 'PENDING_VERIFICATION' ||
      candidate.user.emailVerifiedAt
    ) {
      throw this.invalidToken();
    }

    if (dto.adultConfirmed !== true) {
      throw new BadRequestException('Adult confirmation is required');
    }

    const roleCode =
      dto.accountType === RegistrationAccountType.ADULT_LEARNER
        ? 'STUDENT'
        : dto.accountType === RegistrationAccountType.PARENT
          ? 'PARENT'
          : null;

    if (!roleCode) {
      throw new BadRequestException('Invalid account type');
    }

    // Expensive work outside the transaction.
    const passwordHash = await this.passwords.hash(dto.password);

    await this.prisma.$transaction(async (transaction) => {
      const users = await transaction.$queryRaw<LockedUser[]>`
            SELECT id
            FROM users
            WHERE id = ${candidate.userId}::uuid
              AND status = 'PENDING_VERIFICATION'
              AND email_verified_at IS NULL
              AND NOT EXISTS (
                SELECT 1
                FROM child_profiles cp
                WHERE cp.user_id = users.id
              )
            FOR UPDATE
          `;

      if (users.length !== 1) {
        throw this.invalidToken();
      }

      const now = new Date();

      const consumed = await transaction.verificationToken.updateMany({
        where: {
          id: candidate.id,

          userId: candidate.userId,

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

      const role = await transaction.role.findUnique({
        where: {
          code: roleCode,
        },

        select: {
          id: true,
        },
      });

      if (!role) {
        throw new ServiceUnavailableException(
          'Account setup is temporarily unavailable',
        );
      }

      // Upsert replaces credentials belonging to
      // pending accounts created by the old flow.
      await transaction.credential.upsert({
        where: {
          userId: candidate.userId,
        },

        create: {
          userId: candidate.userId,

          passwordHash,

          passwordChangedAt: now,
        },

        update: {
          passwordHash,

          passwordChangedAt: now,
        },
      });

      // Do not retain roles chosen before
      // email ownership was established.
      await transaction.userRole.deleteMany({
        where: {
          userId: candidate.userId,
        },
      });

      await transaction.userRole.create({
        data: {
          userId: candidate.userId,

          roleId: role.id,
        },
      });

      await transaction.verificationToken.updateMany({
        where: {
          userId: candidate.userId,

          id: {
            not: candidate.id,
          },

          consumedAt: null,

          revokedAt: null,
        },

        data: {
          revokedAt: now,
        },
      });

      await transaction.user.update({
        where: {
          id: candidate.userId,
        },

        data: {
          displayName: dto.displayName.trim(),

          status: 'ACTIVE',

          emailVerifiedAt: now,
        },
      });
    });

    return {
      status: 'VERIFIED',
    };
  }
}
