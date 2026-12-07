const DAY_MS = 24 * 60 * 60 * 1000;

export const PASSWORD_RESET_MAINTENANCE_POLICY = {
  retentionMs: 30 * DAY_MS,

  defaultBatchSize: 100,

  maximumBatchSize: 1000,

  defaultMaximumBatches: 20,

  maximumBatches: 100,

  defaultMaximumRuntimeMs: 30_000,

  maximumRuntimeMs: 120_000,

  suggestedIntervalMs: 60 * 60 * 1000,
} as const;

export type PasswordResetMaintenanceStopReason =
  'NO_MORE_AVAILABLE' | 'BATCH_LIMIT' | 'TIME_LIMIT' | 'ABORTED';

export interface PasswordResetMaintenanceOptions {
  readonly batchSize?: number;

  readonly maximumBatches?: number;

  readonly maximumRuntimeMs?: number;

  readonly signal?: AbortSignal;
}

export interface PasswordResetMaintenanceResult {
  readonly deletedTokens: number;

  readonly processedBatches: number;

  readonly durationMs: number;

  readonly stopReason: PasswordResetMaintenanceStopReason;
}
