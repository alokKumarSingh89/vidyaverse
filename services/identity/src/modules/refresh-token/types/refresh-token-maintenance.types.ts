export interface RefreshTokenMaintenanceOptions {
  readonly batchSize?: number;

  readonly maximumBatches?: number;

  readonly maximumRuntimeMs?: number;

  readonly signal?: AbortSignal;
}

export interface RefreshTokenMaintenanceBatchResult {
  readonly synchronizedFamilies: number;

  readonly revokedTokens: number;

  readonly deletedFamilies: number;
}

export type RefreshTokenMaintenanceStopReason =
  'NO_MORE_AVAILABLE' | 'BATCH_LIMIT' | 'TIME_LIMIT' | 'ABORTED';

export interface RefreshTokenMaintenanceResult extends RefreshTokenMaintenanceBatchResult {
  readonly processedBatches: number;

  readonly durationMs: number;

  readonly stopReason: RefreshTokenMaintenanceStopReason;
}
