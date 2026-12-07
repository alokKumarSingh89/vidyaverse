export const SUPER_ADMIN_PROVISIONING_POLICY = {
  transactionMaxWaitMs: 5_000,

  transactionTimeoutMs: 10_000,

  allowedEnvironments: ['development', 'test'],
} as const;

export const SUPER_ADMIN_PROVISIONING_ERROR = {
  INVALID_USER_ID: 'Invalid provisioning user identifier',

  USER_NOT_FOUND: 'Provisioning user not found',

  USER_NOT_ELIGIBLE: 'Provisioning user is not eligible',

  ROLE_NOT_FOUND: 'SUPER_ADMIN role is not configured',

  ALREADY_PROVISIONED: 'SUPER_ADMIN has already been provisioned',

  UNAVAILABLE: 'SUPER_ADMIN provisioning temporarily unavailable',

  ENVIRONMENT_NOT_ALLOWED:
    'SUPER_ADMIN provisioning is not allowed in this environment',
} as const;
