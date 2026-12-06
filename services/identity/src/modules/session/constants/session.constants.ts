const SECOND_MS = 1_000;

const MINUTE_MS = 60 * SECOND_MS;

const HOUR_MS = 60 * MINUTE_MS;

const DAY_MS = 24 * HOUR_MS;

export const SESSION_POLICY = {
  accessTokenTtlSeconds: 5 * 60,

  inactivityTimeoutMs: 7 * DAY_MS,

  absoluteTimeoutMs: 30 * DAY_MS,
} as const;

export const SESSION_EXPIRATION_POLICY = {
  defaultBatchSize: 100,

  maximumBatchSize: 1_000,

  suggestedIntervalMs: 60 * SECOND_MS,
} as const;
