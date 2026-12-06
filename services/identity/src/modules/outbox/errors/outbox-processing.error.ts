export const OUTBOX_FAILURE_KIND = {
  TRANSIENT: 'TRANSIENT',

  PERMANENT: 'PERMANENT',

  INFRASTRUCTURE: 'INFRASTRUCTURE',
} as const;

export type OutboxFailureKind =
  (typeof OUTBOX_FAILURE_KIND)[keyof typeof OUTBOX_FAILURE_KIND];

export const OUTBOX_ERROR_CODE = {
  UNSUPPORTED_EVENT_TYPE: 'UNSUPPORTED_EVENT_TYPE',

  INVALID_EVENT_PAYLOAD: 'INVALID_EVENT_PAYLOAD',

  TOKEN_DECRYPTION_FAILED: 'TOKEN_DECRYPTION_FAILED',

  SMTP_TEMPORARY_FAILURE: 'SMTP_TEMPORARY_FAILURE',

  SMTP_PERMANENT_FAILURE: 'SMTP_PERMANENT_FAILURE',

  SMTP_CONFIGURATION_FAILURE: 'SMTP_CONFIGURATION_FAILURE',

  SMTP_NETWORK_FAILURE: 'SMTP_NETWORK_FAILURE',

  SMTP_UNKNOWN_FAILURE: 'SMTP_UNKNOWN_FAILURE',

  DATABASE_UNAVAILABLE: 'DATABASE_UNAVAILABLE',

  UNKNOWN_PROCESSING_FAILURE: 'UNKNOWN_PROCESSING_FAILURE',
} as const;

export type OutboxErrorCode =
  (typeof OUTBOX_ERROR_CODE)[keyof typeof OUTBOX_ERROR_CODE];

export interface OutboxFailure {
  kind: OutboxFailureKind;

  code: OutboxErrorCode;
}

export class OutboxProcessingError extends Error {
  constructor(
    public readonly kind: OutboxFailureKind,

    public readonly code: OutboxErrorCode,
  ) {
    super(code);

    this.name = 'OutboxProcessingError';
  }
}
