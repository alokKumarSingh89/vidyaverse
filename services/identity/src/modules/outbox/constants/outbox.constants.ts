export const OUTBOX_EVENT_TYPE = {
  EMAIL_VERIFICATION_REQUESTED: 'identity.email.verification.requested.v1',

  PASSWORD_RESET_REQUESTED: 'identity.password.reset.requested.v1',
} as const;

export const OUTBOX_POLICY = {
  maximumAttempts: 5,

  leaseDurationMs: 120_000,

  heartbeatIntervalMs: 30_000,

  initialRetryDelayMs: 5_000,

  maximumRetryDelayMs: 300_000,
} as const;
