import { Inject, Injectable } from '@nestjs/common';

import { performance } from 'node:perf_hooks';

import { PrismaService } from '../../database/prisma.service.js';

import { REFRESH_TOKEN_MAINTENANCE_POLICY } from '../constants/refresh-token-maintenance.constants.js';

import type {
  RefreshTokenMaintenanceOptions,
  RefreshTokenMaintenanceBatchResult,
  RefreshTokenMaintenanceResult,
  RefreshTokenMaintenanceStopReason,
} from '../types/refresh-token-maintenance.types.js';

function validateInteger(value: number, maximum: number, name: string): number {
  if (!Number.isSafeInteger(value) || value < 1 || value > maximum) {
    throw new RangeError(`Invalid ${name}`);
  }

  return value;
}

@Injectable()
export class RefreshTokenMaintenanceService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async processBatch(
    batchSize: number = REFRESH_TOKEN_MAINTENANCE_POLICY.defaultBatchSize,
  ): Promise<RefreshTokenMaintenanceBatchResult> {
    validateInteger(
      batchSize,

      REFRESH_TOKEN_MAINTENANCE_POLICY.maximumBatchSize,

      'refresh token maintenance batch size',
    );

    return this.prisma.$transaction(
      async (tx) => {
        const synchronizedFamilies = await tx.$queryRaw<Array<{ id: string }>>`
            WITH candidates AS (
              SELECT
                f.id,
                s.status AS session_status,
                s.revocation_reason
                  AS session_revocation_reason
              FROM refresh_token_families f
              INNER JOIN sessions s
                ON s.id = f.session_id
              WHERE
                f.status = 'ACTIVE'
                AND (
                  s.status IN ('REVOKED', 'EXPIRED')
                  OR f.expires_at <= statement_timestamp()
                )
              ORDER BY f.expires_at, f.id
              LIMIT ${batchSize}
              FOR UPDATE OF f SKIP LOCKED
            )
            UPDATE refresh_token_families f
            SET
              status = CASE
                WHEN candidates.session_status = 'REVOKED'
                  AND candidates.session_revocation_reason =
                    'REFRESH_TOKEN_REUSE'
                THEN 'COMPROMISED'::"RefreshTokenFamilyStatus"

                WHEN candidates.session_status = 'REVOKED'
                THEN 'REVOKED'::"RefreshTokenFamilyStatus"

                ELSE 'EXPIRED'::"RefreshTokenFamilyStatus"
              END,

              revoked_at = CASE
                WHEN candidates.session_status = 'REVOKED'
                THEN clock_timestamp()
                ELSE NULL
              END,

              compromised_at = CASE
                WHEN candidates.session_status = 'REVOKED'
                  AND candidates.session_revocation_reason =
                    'REFRESH_TOKEN_REUSE'
                THEN clock_timestamp()
                ELSE NULL
              END,

              revocation_reason = CASE
                WHEN candidates.session_status <> 'REVOKED'
                THEN NULL

                WHEN candidates.session_revocation_reason =
                  'REFRESH_TOKEN_REUSE'
                THEN 'TOKEN_REUSE'::"RefreshTokenRevocationReason"

                WHEN candidates.session_revocation_reason =
                  'USER_LOGOUT'
                THEN 'USER_LOGOUT'::"RefreshTokenRevocationReason"

                WHEN candidates.session_revocation_reason =
                  'USER_LOGOUT_ALL'
                THEN 'USER_LOGOUT_ALL'::"RefreshTokenRevocationReason"

                WHEN candidates.session_revocation_reason =
                  'DEVICE_REMOVED'
                THEN 'DEVICE_REMOVED'::"RefreshTokenRevocationReason"

                WHEN candidates.session_revocation_reason =
                  'PASSWORD_CHANGED'
                THEN 'PASSWORD_CHANGED'::"RefreshTokenRevocationReason"

                WHEN candidates.session_revocation_reason =
                  'ACCOUNT_SUSPENDED'
                THEN 'ACCOUNT_SUSPENDED'::"RefreshTokenRevocationReason"

                WHEN candidates.session_revocation_reason =
                  'ADMIN_REVOKED'
                THEN 'ADMIN_REVOKED'::"RefreshTokenRevocationReason"

                ELSE 'SECURITY_POLICY'::"RefreshTokenRevocationReason"
              END,

              updated_at = clock_timestamp()

            FROM candidates
            WHERE f.id = candidates.id
              AND f.status = 'ACTIVE'
            RETURNING f.id
          `;

        let revokedTokens = 0;

        if (synchronizedFamilies.length > 0) {
          const familyIds = synchronizedFamilies.map((family) => family.id);

          const timestamps = await tx.$queryRaw<Array<{ now: Date }>>`
      SELECT date_trunc(
        'milliseconds',
        clock_timestamp()
      ) AS "now"
    `;

          const now = timestamps[0]?.now;

          if (!(now instanceof Date)) {
            throw new Error('Unable to obtain database time');
          }

          const result = await tx.refreshToken.updateMany({
            where: {
              familyId: {
                in: familyIds,
              },

              consumedAt: null,

              revokedAt: null,
            },

            data: {
              revokedAt: now,
            },
          });

          revokedTokens = result.count;
        }

        const deletedFamilies = await tx.$queryRaw<Array<{ id: string }>>`
            WITH candidates AS (
              SELECT f.id
              FROM refresh_token_families f
              WHERE
                f.status IN (
                  'REVOKED',
                  'COMPROMISED',
                  'EXPIRED'
                )
                AND f.updated_at <= (
                  statement_timestamp()
                  - (
                    ${REFRESH_TOKEN_MAINTENANCE_POLICY.retentionMs}::bigint
                    * INTERVAL '1 millisecond'
                  )
                )
              ORDER BY f.updated_at, f.id
              LIMIT ${batchSize}
              FOR UPDATE OF f SKIP LOCKED
            )
            DELETE FROM refresh_token_families f
            USING candidates
            WHERE f.id = candidates.id
            RETURNING f.id
          `;

        return {
          synchronizedFamilies: synchronizedFamilies.length,

          revokedTokens,

          deletedFamilies: deletedFamilies.length,
        };
      },

      {
        maxWait: 5_000,

        timeout: 10_000,
      },
    );
  }

  async run(
    options: RefreshTokenMaintenanceOptions = {},
  ): Promise<RefreshTokenMaintenanceResult> {
    const batchSize = validateInteger(
      options.batchSize ?? REFRESH_TOKEN_MAINTENANCE_POLICY.defaultBatchSize,

      REFRESH_TOKEN_MAINTENANCE_POLICY.maximumBatchSize,

      'batch size',
    );

    const maximumBatches = validateInteger(
      options.maximumBatches ??
        REFRESH_TOKEN_MAINTENANCE_POLICY.defaultMaximumBatches,

      REFRESH_TOKEN_MAINTENANCE_POLICY.maximumBatches,

      'maximum batches',
    );

    const maximumRuntimeMs = validateInteger(
      options.maximumRuntimeMs ??
        REFRESH_TOKEN_MAINTENANCE_POLICY.defaultMaximumRuntimeMs,

      REFRESH_TOKEN_MAINTENANCE_POLICY.maximumRuntimeMs,

      'maximum runtime',
    );

    const startedAt = performance.now();

    let processedBatches = 0;

    let synchronizedFamilies = 0;

    let revokedTokens = 0;

    let deletedFamilies = 0;

    let stopReason: RefreshTokenMaintenanceStopReason = 'BATCH_LIMIT';

    while (processedBatches < maximumBatches) {
      if (options.signal?.aborted) {
        stopReason = 'ABORTED';

        break;
      }

      if (performance.now() - startedAt >= maximumRuntimeMs) {
        stopReason = 'TIME_LIMIT';

        break;
      }

      const result = await this.processBatch(batchSize);

      processedBatches++;

      synchronizedFamilies += result.synchronizedFamilies;

      revokedTokens += result.revokedTokens;

      deletedFamilies += result.deletedFamilies;

      if (
        result.synchronizedFamilies < batchSize &&
        result.deletedFamilies < batchSize
      ) {
        stopReason = 'NO_MORE_AVAILABLE';

        break;
      }
    }

    return {
      processedBatches,

      synchronizedFamilies,

      revokedTokens,

      deletedFamilies,

      durationMs: Math.round(performance.now() - startedAt),

      stopReason,
    };
  }
}
