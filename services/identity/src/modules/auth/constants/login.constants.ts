export const LOGIN_POLICY = {
  maximumEmailLength: 254,

  maximumPasswordLength: 128,

  maximumDeviceNameLength: 150,

  transactionMaxWaitMs: 5_000,

  transactionTimeoutMs: 10_000,

  invalidCredentialsMessage: 'Invalid email or password',
} as const;

export const DUMMY_PASSWORD_HASH = Symbol('DUMMY_PASSWORD_HASH');
