export const SECURITY_AUDIT_POLICY = {
  defaultPageSize: 20,

  maximumPageSize: 100,

  maximumCursorLength: 256,
} as const;

export const SECURITY_AUDIT_ERROR = {
  INVALID_CURSOR: 'Invalid security audit cursor',

  INVALID_DATE_RANGE: 'Invalid security audit date range',

  UNAVAILABLE: 'Security audit temporarily unavailable',
} as const;
