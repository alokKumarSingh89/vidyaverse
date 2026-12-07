export const PASSWORD_RESET_POLICY = {
  randomBytes: 32,

  encodedTokenLength: 43,

  tokenHashLength: 64,

  tokenEncoding: 'base64url',

  hashEncoding: 'hex',

  hashAlgorithm: 'sha256',

  tokenTtlMs: 15 * 60_000,

  requestCooldownMs: 60_000,

  accountRequestLimit: 3,

  accountRequestWindowMs: 60 * 60_000,

  ipRequestLimit: 5,

  ipRequestWindowMs: 15 * 60_000,

  transactionMaxWaitMs: 5_000,

  transactionTimeoutMs: 10_000,

  invalidTokenMessage: 'Invalid or expired password reset token',

  genericResponseMessage:
    'If an eligible account exists, password reset instructions will be sent.',
} as const;
