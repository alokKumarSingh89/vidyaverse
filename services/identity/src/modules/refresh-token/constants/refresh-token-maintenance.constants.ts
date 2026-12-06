const DAY_MS = 24 * 60 * 60 * 1000;

export const REFRESH_TOKEN_MAINTENANCE_POLICY = {
  defaultBatchSize: 100,

  maximumBatchSize: 1000,

  defaultMaximumBatches: 20,

  maximumBatches: 100,

  defaultMaximumRuntimeMs: 30_000,

  maximumRuntimeMs: 120_000,

  retentionMs: 30 * DAY_MS,

  suggestedIntervalMs: 15 * 60 * 1000,
} as const;
