import { Inject, Injectable } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

import { SESSION_EXPIRATION_POLICY } from '../constants/session.constants.js';

import type { SessionExpirationResult } from '../types/session.types.js';

@Injectable()
export class SessionExpirationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async expireBatch(
    batchSize: number = SESSION_EXPIRATION_POLICY.defaultBatchSize,
  ): Promise<SessionExpirationResult> {
    this.assertValidBatchSize(batchSize);

    const expiredSessions = await this.prisma.$executeRaw`
        WITH candidates AS (
          SELECT id
          FROM sessions
          WHERE status = 'ACTIVE'
            AND revoked_at IS NULL
            AND expires_at <= statement_timestamp()
          ORDER BY expires_at ASC, id ASC
          LIMIT ${batchSize}::integer
          FOR UPDATE SKIP LOCKED
        )
        UPDATE sessions AS s
        SET
          status = 'EXPIRED',
          updated_at = clock_timestamp()
        FROM candidates AS c
        WHERE s.id = c.id
          AND s.status = 'ACTIVE'
          AND s.revoked_at IS NULL
          AND s.expires_at <= statement_timestamp()
      `;

    return {
      expiredSessions,
    };
  }

  private assertValidBatchSize(batchSize: number): void {
    if (
      !Number.isInteger(batchSize) ||
      batchSize < 1 ||
      batchSize > SESSION_EXPIRATION_POLICY.maximumBatchSize
    ) {
      throw new RangeError('Invalid session expiration batch size');
    }
  }
}
