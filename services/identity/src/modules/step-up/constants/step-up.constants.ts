export const STEP_UP_POLICY = {
  otpLength: 6,

  otpTtlMs: 5 * 60_000,

  authorizationTtlMs: 2 * 60_000,

  maximumAttempts: 5,

  resendCooldownMs: 60_000,

  authorizationTokenBytes: 32,

  minimumSecretBytes: 32,
} as const;

export const STEP_UP_ERROR = {
  INVALID_CREDENTIALS: 'Administrator verification failed',

  INVALID_CHALLENGE: 'Invalid or expired verification challenge',

  INVALID_OTP: 'Invalid or expired verification code',

  INVALID_AUTHORIZATION: 'Additional administrator verification is required',

  RATE_LIMITED: 'Too many verification requests',

  UNAVAILABLE: 'Administrator verification is temporarily unavailable',
} as const;
