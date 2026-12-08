export const AUTHENTICATION_POLICY = {
  algorithm: 'RS256',

  tokenType: 'at+jwt',

  maximumTokenLength: 8192,

  clockToleranceSeconds: 5,

  identityTimeoutMs: 3000,

  maximumContextBytes: 65536,

  maximumPermissions: 512,

  maximumPermissionLength: 128,

  jwksCacheMaxAgeMs: 600000,

  jwksCooldownDurationMs: 30000,

  jwksTimeoutMs: 3000,

  authenticationContextPath: '/api/v1/users/me/authentication-context',

  jwksPath: '/.well-known/jwks.json',
} as const;

export const AUTHENTICATION_ERROR = {
  UNAUTHORIZED: 'Authentication required',

  UNAVAILABLE: 'Authentication temporarily unavailable',

  FORBIDDEN: 'Insufficient privileges',
} as const;
