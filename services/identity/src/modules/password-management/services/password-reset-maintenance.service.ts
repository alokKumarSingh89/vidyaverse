import { performance } from 'node:perf_hooks';

import { Inject, Injectable } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

import { PASSWORD_RESET_MAINTENANCE_POLICY as POLICY } from '../constants/password-reset-maintenance.constants.js';

import type {
  PasswordResetMaintenanceOptions,
  PasswordResetMaintenanceResult,
  PasswordResetMaintenanceStopReason,
} from '../constants/password-reset-maintenance.constants.js';

@Injectable()
export class PasswordResetMaintenanceService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async run(
    options: PasswordResetMaintenanceOptions = {},
  ): Promise<PasswordResetMaintenanceResult> {
    const batchSize = this.validateInteger(
      'batchSize',
      options.batchSize ?? POLICY.defaultBatchSize,
      POLICY.maximumBatchSize,
    );

    const maximumBatches = this.validateInteger(
      'maximumBatches',
      options.maximumBatches ?? POLICY.defaultMaximumBatches,
      POLICY.maximumBatches,
    );

    const maximumRuntimeMs = this.validateInteger(
      'maximumRuntimeMs',
      options.maximumRuntimeMs ?? POLICY.defaultMaximumRuntimeMs,
      POLICY.maximumRuntimeMs,
    );

    const startedAt = performance.now();

    let deletedTokens = 0;

    let processedBatches = 0;

    let stopReason: PasswordResetMaintenanceStopReason = 'BATCH_LIMIT';

    while (processedBatches < maximumBatches) {
      if (options.signal?.aborted) {
        stopReason = 'ABORTED';

        break;
      }

      if (performance.now() - startedAt >= maximumRuntimeMs) {
        stopReason = 'TIME_LIMIT';

        break;
      }

      const deleted = await this.deleteBatch(batchSize);

      processedBatches += 1;

      deletedTokens += deleted;

      if (deleted < batchSize) {
        stopReason = 'NO_MORE_AVAILABLE';

        break;
      }
    }

    return {
      deletedTokens,

      processedBatches,

      durationMs: Math.round(performance.now() - startedAt),

      stopReason,
    };
  }

  private async deleteBatch(batchSize: number): Promise<number> {
    return this.prisma.$executeRaw`
      WITH cutoff AS (
        SELECT
          clock_timestamp()
          - (
            ${POLICY.retentionMs}::bigint
            * interval '1 millisecond'
          ) AS value
      ),
      candidates AS (
        SELECT token.id
        FROM password_reset_tokens AS token
        CROSS JOIN cutoff
        WHERE token.created_at <= cutoff.value
          AND token.expires_at <= cutoff.value
          AND (
            token.consumed_at IS NULL
            OR token.consumed_at <= cutoff.value
          )
          AND (
            token.revoked_at IS NULL
            OR token.revoked_at <= cutoff.value
          )
        ORDER BY token.expires_at, token.id
        LIMIT ${batchSize}::integer
        FOR UPDATE OF token SKIP LOCKED
      )
      DELETE FROM password_reset_tokens AS token
      USING candidates
      WHERE token.id = candidates.id
    `;
  }

  private validateInteger(
    name: string,

    value: number,

    maximum: number,
  ): number {
    if (!Number.isSafeInteger(value) || value < 1 || value > maximum) {
      throw new RangeError(
        `${name} must be an integer between 1 and ${maximum}`,
      );
    }

    return value;
  }
}
