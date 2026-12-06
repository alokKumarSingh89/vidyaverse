import {
  OUTBOX_ERROR_CODE,
  OUTBOX_FAILURE_KIND,
  OutboxProcessingError,
} from '../errors/outbox-processing.error.js';

import type { OutboxFailure } from '../errors/outbox-processing.error.js';

const NETWORK_ERROR_CODES = new Set<string>([
  'ETIMEDOUT',
  'ECONNECTION',
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EAI_AGAIN',
  'ESOCKET',
]);

const CONFIGURATION_ERROR_CODES = new Set<string>([
  'EAUTH',
  'ENOAUTH',
  'ECONFIG',
  'ETLS',
  'ENOTFOUND',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function classifySmtpFailure(error: unknown): OutboxFailure {
  if (!isRecord(error)) {
    return {
      kind: OUTBOX_FAILURE_KIND.TRANSIENT,

      code: OUTBOX_ERROR_CODE.SMTP_UNKNOWN_FAILURE,
    };
  }

  const code =
    typeof error.code === 'string' ? error.code.toUpperCase() : undefined;

  const responseCode =
    typeof error.responseCode === 'number' &&
    Number.isInteger(error.responseCode)
      ? error.responseCode
      : undefined;

  // Explicit temporary SMTP responses
  // take precedence over generic error codes.
  if (responseCode !== undefined && responseCode >= 400 && responseCode < 500) {
    return {
      kind: OUTBOX_FAILURE_KIND.TRANSIENT,

      code: OUTBOX_ERROR_CODE.SMTP_TEMPORARY_FAILURE,
    };
  }

  // Authentication, DNS and TLS configuration
  // problems require operational investigation.
  if (
    (code && CONFIGURATION_ERROR_CODES.has(code)) ||
    responseCode === 530 ||
    responseCode === 535 ||
    responseCode === 538
  ) {
    return {
      kind: OUTBOX_FAILURE_KIND.INFRASTRUCTURE,

      code: OUTBOX_ERROR_CODE.SMTP_CONFIGURATION_FAILURE,
    };
  }

  if (responseCode !== undefined && responseCode >= 500 && responseCode < 600) {
    return {
      kind: OUTBOX_FAILURE_KIND.PERMANENT,

      code: OUTBOX_ERROR_CODE.SMTP_PERMANENT_FAILURE,
    };
  }

  if (code && NETWORK_ERROR_CODES.has(code)) {
    return {
      kind: OUTBOX_FAILURE_KIND.TRANSIENT,

      code: OUTBOX_ERROR_CODE.SMTP_NETWORK_FAILURE,
    };
  }

  // Unknown SMTP errors receive bounded retries.
  return {
    kind: OUTBOX_FAILURE_KIND.TRANSIENT,

    code: OUTBOX_ERROR_CODE.SMTP_UNKNOWN_FAILURE,
  };
}

export function classifyOutboxFailure(error: unknown): OutboxFailure {
  if (error instanceof OutboxProcessingError) {
    return {
      kind: error.kind,

      code: error.code,
    };
  }

  // Unexpected application failures should not
  // be mistaken for ordinary SMTP failures.
  return {
    kind: OUTBOX_FAILURE_KIND.INFRASTRUCTURE,

    code: OUTBOX_ERROR_CODE.UNKNOWN_PROCESSING_FAILURE,
  };
}
