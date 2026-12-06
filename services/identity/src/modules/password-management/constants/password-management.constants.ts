export const PASSWORD_MANAGEMENT_POLICY = {
  transactionMaxWaitMs: 5_000,

  transactionTimeoutMs: 10_000,

  invalidCredentialsMessage: 'Current password is incorrect',

  passwordReuseMessage: 'New password must be different from current password',

  credentialChangedMessage:
    'Credentials have changed. Please authenticate again',
} as const;
