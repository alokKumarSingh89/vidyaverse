import { Inject, Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { StepUpChallengeStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import type { CreateStepUpChallengeInput } from '../types/step-up.types.js';

@Injectable()
export class StepUpRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async getDatabaseTime(transaction: Prisma.TransactionClient): Promise<Date> {
    const [clock] = await transaction.$queryRaw<{ now: Date }[]>`
      SELECT clock_timestamp() AS now
    `;

    if (!clock) {
      throw new Error('Database clock unavailable');
    }

    return clock.now;
  }

  async findLatestChallenge(
    transaction: Prisma.TransactionClient,
    actorUserId: string,
  ) {
    return transaction.stepUpChallenge.findFirst({
      where: {
        actorUserId,
      },

      orderBy: [
        {
          createdAt: 'desc',
        },
        {
          id: 'desc',
        },
      ],

      select: {
        id: true,
        createdAt: true,
      },
    });
  }

  async cancelOutstandingChallenges(
    transaction: Prisma.TransactionClient,
    actorUserId: string,
  ): Promise<number> {
    const result = await transaction.stepUpChallenge.updateMany({
      where: {
        actorUserId,

        status: {
          in: [StepUpChallengeStatus.PENDING, StepUpChallengeStatus.VERIFIED],
        },
      },

      data: {
        status: StepUpChallengeStatus.CANCELLED,
        authorizationHash: null,
      },
    });

    return result.count;
  }

  async createChallenge(
    transaction: Prisma.TransactionClient,
    input: {
      id: string;
      request: CreateStepUpChallengeInput;
      otpHash: string;
      expiresAt: Date;
      createdAt: Date;
    },
  ): Promise<void> {
    await transaction.stepUpChallenge.create({
      data: {
        id: input.id,

        actorUserId: input.request.actor.userId,

        actorSessionId: input.request.actor.sessionId,

        targetUserId: input.request.targetUserId,

        roleCode: input.request.roleCode,

        operation: input.request.operation,
        ...(input.request.requestDigest !== undefined
          ? {
              requestDigest: input.request.requestDigest,
            }
          : {}),


        otpHash: input.otpHash,

        expiresAt: input.expiresAt,

        createdAt: input.createdAt,

        status: StepUpChallengeStatus.PENDING,
      },
    });
  }

  async deleteExpiredChallenges(retentionCutoff: Date): Promise<number> {
    const result = await this.prisma.stepUpChallenge.deleteMany({
      where: {
        expiresAt: {
          lt: retentionCutoff,
        },

        OR: [
          {
            authorizationExpiresAt: null,
          },
          {
            authorizationExpiresAt: {
              lt: retentionCutoff,
            },
          },
        ],
      },
    });

    return result.count;
  }
}
