import { Inject, Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { PrismaService } from '../../database/prisma.service.js';

import { isUuid } from '../../token/utils/access-token-claims.util.js';

import { REFRESH_TOKEN_POLICY } from '../constants/refresh-token.constants.js';

import { InvalidRefreshTokenError } from '../errors/invalid-refresh-token.error.js';

import { RefreshTokenRepository } from '../repositories/refresh-token.repository.js';

import type {
  InitialRefreshTokenInput,
  IssuedRefreshToken,
} from '../types/refresh-token.types.js';

import { RefreshTokenGeneratorService } from './refresh-token-generator.service.js';

@Injectable()
export class RefreshTokenIssuanceService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(RefreshTokenRepository)
    private readonly repository: RefreshTokenRepository,

    @Inject(RefreshTokenGeneratorService)
    private readonly generator: RefreshTokenGeneratorService,
  ) {}

  async issueInitialToken(
    input: InitialRefreshTokenInput,

    transaction?: Prisma.TransactionClient,
  ): Promise<IssuedRefreshToken> {
    if (!isUuid(input.userId) || !isUuid(input.sessionId)) {
      throw new InvalidRefreshTokenError();
    }

    if (transaction) {
      return this.issueWithinTransaction(transaction, input);
    }

    return this.prisma.$transaction((tx) =>
      this.issueWithinTransaction(tx, input),
    );
  }

  private async issueWithinTransaction(
    tx: Prisma.TransactionClient,

    input: InitialRefreshTokenInput,
  ): Promise<IssuedRefreshToken> {
    const context = await this.repository.lockSessionContext(
      tx,

      input.userId,

      input.sessionId,
    );

    if (!context?.eligible) {
      throw new InvalidRefreshTokenError();
    }

    const existingFamily = await this.repository.findFamilyBySessionId(
      tx,

      input.sessionId,
    );

    if (existingFamily) {
      throw new InvalidRefreshTokenError();
    }

    const { session, now } = context;

    const family = await this.repository.createFamily(
      tx,

      {
        sessionId: session.id,

        expiresAt: session.absoluteExpiresAt,

        now,
      },
    );

    const expiresAt = this.generator.calculateExpiration({
      now,

      sessionExpiresAt: session.expiresAt,

      sessionAbsoluteExpiresAt: session.absoluteExpiresAt,

      familyExpiresAt: family.expiresAt,
    });

    const material = this.generator.generate();

    await this.repository.createToken(
      tx,

      {
        familyId: family.id,

        tokenHash: material.tokenHash,

        generation: REFRESH_TOKEN_POLICY.initialGeneration,

        issuedAt: now,

        expiresAt,
      },
    );

    return {
      refreshToken: material.token,

      expiresAt,
    };
  }
}
