import { Inject, Injectable } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

import { Prisma } from '../../../generated/prisma/client.js';

import { OutboxService } from '../../outbox/services/outbox.service.js';

import { VerificationTokenService } from './verification-token.service.js';

import type { RegisterDto } from '../dto/register.dto.js';

import type { RegistrationResponseDto } from '../dto/registration-response.dto.js';

const REGISTRATION_RESPONSE: RegistrationResponseDto = {
  status: 'ACCEPTED',

  message:
    'Your registration request has been received. Account verification is required before signing in.',
};

@Injectable()
export class RegistrationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(VerificationTokenService)
    private readonly verificationTokens: VerificationTokenService,

    @Inject(OutboxService)
    private readonly outbox: OutboxService,
  ) {}

  async register(dto: RegisterDto): Promise<RegistrationResponseDto> {
    const email = dto.email.trim().toLowerCase();

    const generated = this.verificationTokens.generate();

    try {
      await this.prisma.$transaction(async (transaction) => {
        const user = await transaction.user.create({
          data: {
            email,

            displayName: 'Pending learner',

            status: 'PENDING_VERIFICATION',
          },

          select: {
            id: true,
          },
        });

        const token = await transaction.verificationToken.create({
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

            verificationTokenId: token.id,

            rawToken: generated.rawToken,
          },
        );
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existingUser = await this.prisma.user.findUnique({
          where: {
            email,
          },

          select: {
            id: true,
          },
        });

        if (existingUser) {
          return REGISTRATION_RESPONSE;
        }
      }

      throw error;
    }

    return REGISTRATION_RESPONSE;
  }
}
