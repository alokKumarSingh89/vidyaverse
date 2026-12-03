import { BadRequestException, Inject, Injectable } from '@nestjs/common';

import { UserStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { VerificationTokenService } from './verification-token.service.js';

export interface EmailVerificationResponse {
  status: 'VERIFIED';
}

@Injectable()
export class EmailVerificationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(VerificationTokenService)
    private readonly tokens: VerificationTokenService,
  ) {}

  private invalidToken(): BadRequestException {
    return new BadRequestException('Verification link is invalid or expired');
  }

  async verify(rawToken: string): Promise<EmailVerificationResponse> {
    const tokenHash = this.tokens.hash(rawToken);

    return this.prisma.$transaction(async (transaction) => {
      const verification = await transaction.verificationToken.findUnique({
        where: {
          tokenHash,
        },

        select: {
          id: true,

          userId: true,

          consumedAt: true,

          revokedAt: true,

          expiresAt: true,
        },
      });

      if (!verification) {
        throw this.invalidToken();
      }

      const now = new Date();

      if (
        verification.consumedAt ||
        verification.revokedAt ||
        verification.expiresAt <= now
      ) {
        throw this.invalidToken();
      }

      // Lock/update the user first to maintain
      // consistent ordering for this user's tokens.
      const activated = await transaction.user.updateMany({
        where: {
          id: verification.userId,

          status: UserStatus.PENDING_VERIFICATION,

          emailVerifiedAt: null,
        },

        data: {
          status: UserStatus.ACTIVE,

          emailVerifiedAt: now,
        },
      });

      if (activated.count !== 1) {
        throw this.invalidToken();
      }

      const consumed = await transaction.verificationToken.updateMany({
        where: {
          id: verification.id,

          consumedAt: null,

          revokedAt: null,

          expiresAt: {
            gt: new Date(),
          },
        },

        data: {
          consumedAt: new Date(),
        },
      });

      if (consumed.count !== 1) {
        throw this.invalidToken();
      }

      await transaction.verificationToken.updateMany({
        where: {
          userId: verification.userId,

          id: {
            not: verification.id,
          },

          consumedAt: null,

          revokedAt: null,
        },

        data: {
          revokedAt: new Date(),
        },
      });

      return {
        status: 'VERIFIED',
      };
    });
  }
}
