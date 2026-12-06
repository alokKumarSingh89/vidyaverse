import { Inject, Injectable, Logger } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { RefreshTokenFamilyStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { SessionRenewalService } from '../../session/services/session-renewal.service.js';

import { InvalidRefreshTokenError } from '../errors/invalid-refresh-token.error.js';

import { RefreshTokenRepository } from '../repositories/refresh-token.repository.js';

import type { RefreshTokenRotationResult } from '../types/refresh-token-transaction.types.js';

import type {
  RotateRefreshTokenInput,
  RotatedRefreshToken,
} from '../types/refresh-token.types.js';

import { RefreshTokenGeneratorService } from './refresh-token-generator.service.js';

@Injectable()
export class RefreshTokenRotationService {
  private readonly logger = new Logger(RefreshTokenRotationService.name);

  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(RefreshTokenRepository)
    private readonly repository: RefreshTokenRepository,

    @Inject(RefreshTokenGeneratorService)
    private readonly generator: RefreshTokenGeneratorService,

    @Inject(SessionRenewalService)
    private readonly sessionRenewal: SessionRenewalService,
  ) {}

  async rotate(input: RotateRefreshTokenInput): Promise<RotatedRefreshToken> {
    if (!this.generator.isValid(input.refreshToken)) {
      throw new InvalidRefreshTokenError();
    }

    const tokenHash = this.generator.hash(input.refreshToken);

    const result = await this.prisma.$transaction(
      (tx) =>
        this.rotateWithinTransaction(
          tx,

          tokenHash,
        ),

      {
        maxWait: 5_000,

        timeout: 10_000,
      },
    );

    if (result.status === 'REUSE_DETECTED') {
      this.logger.warn('REFRESH_TOKEN_REUSE_DETECTED');

      // Throw only after the transaction commits.
      // Otherwise compromise and revocation
      // changes would be rolled back.

      throw new InvalidRefreshTokenError();
    }

    if (result.status === 'INVALID') {
      throw new InvalidRefreshTokenError();
    }

    return result.value;
  }

  private async rotateWithinTransaction(
    tx: Prisma.TransactionClient,

    tokenHash: string,
  ): Promise<RefreshTokenRotationResult> {
    const locator = await this.repository.findTokenLocator(
      tx,

      tokenHash,
    );

    if (!locator) {
      return {
        status: 'INVALID',
      };
    }

    const context = await this.repository.lockTokenContext(
      tx,

      locator,
    );

    if (!context) {
      return {
        status: 'INVALID',
      };
    }

    const { token, family, session, now, eligible } = context;

    if (
      !eligible ||
      token.tokenHash !== tokenHash ||
      family.status !== RefreshTokenFamilyStatus.ACTIVE ||
      family.revokedAt !== null ||
      family.compromisedAt !== null ||
      family.expiresAt.getTime() <= now.getTime()
    ) {
      return {
        status: 'INVALID',
      };
    }

    // Detect reuse before checking the individual
    // token's expiration. Previously consumed tokens
    // remain useful for replay detection while
    // their family and session are active.

    if (token.consumedAt !== null) {
      await this.repository.compromiseFamily(
        tx,

        family.id,

        session.id,

        now,
      );

      return {
        status: 'REUSE_DETECTED',
      };
    }

    if (
      token.revokedAt !== null ||
      token.expiresAt.getTime() <= now.getTime() ||
      token.issuedAt.getTime() > now.getTime()
    ) {
      return {
        status: 'INVALID',
      };
    }

    const generation = this.generator.nextGeneration(token.generation);

    const consumed = await this.repository.consumeToken(
      tx,

      token.id,

      now,
    );

    if (!consumed) {
      throw new Error('Refresh token consumption conflict');
    }

    // Renewal participates in the same transaction.
    // The user, device and session locks are
    // already owned by this transaction.

    await this.sessionRenewal.renewSession(
      {
        userId: session.userId,

        sessionId: session.id,
      },

      tx,
    );

    const renewedSession = await tx.session.findUniqueOrThrow({
      where: {
        id: session.id,
      },
    });

    const issuedAt = await this.repository.getDatabaseTime(tx);

    const expiresAt = this.generator.calculateExpiration({
      now: issuedAt,

      sessionExpiresAt: renewedSession.expiresAt,

      sessionAbsoluteExpiresAt: renewedSession.absoluteExpiresAt,

      familyExpiresAt: family.expiresAt,
    });

    const material = this.generator.generate();

    await this.repository.createToken(
      tx,

      {
        familyId: family.id,

        tokenHash: material.tokenHash,

        generation,

        issuedAt,

        expiresAt,
      },
    );

    return {
      status: 'ROTATED',

      value: {
        refreshToken: material.token,

        expiresAt,

        userId: session.userId,

        sessionId: session.id,
      },
    };
  }
}
