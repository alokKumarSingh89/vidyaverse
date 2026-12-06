import { performance } from 'node:perf_hooks';

import { Inject, Injectable } from '@nestjs/common';

import { SessionExpirationService } from './session-expiration.service.js';

export interface SessionMaintenanceOptions {
  batchSize?: number;
  maximumBatches?: number;
  maximumRuntimeMs?: number;
  signal?: AbortSignal;
}

export type MaintenanceStopReason =
  'NO_MORE_AVAILABLE' | 'BATCH_LIMIT' | 'TIME_LIMIT' | 'ABORTED';

export interface SessionMaintenanceResult {
  processedBatches: number;
  expiredSessions: number;
  durationMs: number;
  stopReason: MaintenanceStopReason;
}

@Injectable()
export class SessionMaintenanceService {
  constructor(
    @Inject(SessionExpirationService)
    private readonly expiration: SessionExpirationService,
  ) {}

  async run(
    options: SessionMaintenanceOptions = {},
  ): Promise<SessionMaintenanceResult> {
    const {
      batchSize = 100,
      maximumBatches = 20,
      maximumRuntimeMs = 30_000,
      signal,
    } = options;

    this.assertIntegerInRange(batchSize, 1, 1_000);

    this.assertIntegerInRange(maximumBatches, 1, 100);

    this.assertIntegerInRange(maximumRuntimeMs, 1, 120_000);

    const startedAt = performance.now();

    let processedBatches = 0;
    let expiredSessions = 0;

    const finish = (
      stopReason: MaintenanceStopReason,
    ): SessionMaintenanceResult => ({
      processedBatches,
      expiredSessions,
      durationMs: performance.now() - startedAt,
      stopReason,
    });

    while (true) {
      if (signal?.aborted) {
        return finish('ABORTED');
      }

      if (processedBatches >= maximumBatches) {
        return finish('BATCH_LIMIT');
      }

      if (performance.now() - startedAt >= maximumRuntimeMs) {
        return finish('TIME_LIMIT');
      }

      const result = await this.expiration.expireBatch(batchSize);

      processedBatches += 1;
      expiredSessions += result.expiredSessions;

      if (signal?.aborted) {
        return finish('ABORTED');
      }

      if (result.expiredSessions < batchSize) {
        return finish('NO_MORE_AVAILABLE');
      }
    }
  }

  private assertIntegerInRange(
    value: number,
    minimum: number,
    maximum: number,
  ): void {
    if (!Number.isInteger(value) || value < minimum || value > maximum) {
      throw new RangeError('Invalid session maintenance configuration');
    }
  }
}
