import { describe, expect, it } from 'vitest';

import {
  OUTBOX_ERROR_CODE,
  OUTBOX_FAILURE_KIND,
  OutboxProcessingError,
} from '../errors/outbox-processing.error.js';

import {
  classifyOutboxFailure,
  classifySmtpFailure,
} from './failure-classifier.util.js';

describe('classifySmtpFailure', () => {
  it.each([421, 450, 451, 452, 454])(
    'classifies SMTP %i as transient',
    (responseCode) => {
      expect(
        classifySmtpFailure({
          responseCode,
        }),
      ).toEqual({
        kind: OUTBOX_FAILURE_KIND.TRANSIENT,

        code: OUTBOX_ERROR_CODE.SMTP_TEMPORARY_FAILURE,
      });
    },
  );

  it.each([550, 551, 552, 553, 554])(
    'classifies SMTP %i as permanent',
    (responseCode) => {
      expect(
        classifySmtpFailure({
          responseCode,
        }),
      ).toEqual({
        kind: OUTBOX_FAILURE_KIND.PERMANENT,

        code: OUTBOX_ERROR_CODE.SMTP_PERMANENT_FAILURE,
      });
    },
  );

  it.each([
    'ETIMEDOUT',
    'ECONNREFUSED',
    'ECONNRESET',
    'ECONNECTION',
    'EAI_AGAIN',
    'ESOCKET',
  ])('classifies %s as a transient network failure', (code) => {
    expect(
      classifySmtpFailure({
        code,
      }),
    ).toEqual({
      kind: OUTBOX_FAILURE_KIND.TRANSIENT,

      code: OUTBOX_ERROR_CODE.SMTP_NETWORK_FAILURE,
    });
  });

  it.each(['EAUTH', 'ENOAUTH', 'ETLS', 'ENOTFOUND'])(
    'classifies %s as infrastructure failure',
    (code) => {
      expect(
        classifySmtpFailure({
          code,
        }),
      ).toEqual({
        kind: OUTBOX_FAILURE_KIND.INFRASTRUCTURE,

        code: OUTBOX_ERROR_CODE.SMTP_CONFIGURATION_FAILURE,
      });
    },
  );

  it.each([530, 535, 538])(
    'classifies SMTP %i as configuration failure',
    (responseCode) => {
      expect(
        classifySmtpFailure({
          responseCode,
        }),
      ).toEqual({
        kind: OUTBOX_FAILURE_KIND.INFRASTRUCTURE,

        code: OUTBOX_ERROR_CODE.SMTP_CONFIGURATION_FAILURE,
      });
    },
  );

  it('prioritizes temporary SMTP responses', () => {
    expect(
      classifySmtpFailure({
        code: 'EAUTH',

        responseCode: 454,
      }),
    ).toEqual({
      kind: OUTBOX_FAILURE_KIND.TRANSIENT,

      code: OUTBOX_ERROR_CODE.SMTP_TEMPORARY_FAILURE,
    });
  });

  it.each([
    null,
    undefined,
    'unexpected error',
    {},
    new Error('Unknown SMTP error'),
  ])('handles unknown SMTP failures safely', (error) => {
    expect(classifySmtpFailure(error)).toEqual({
      kind: OUTBOX_FAILURE_KIND.TRANSIENT,

      code: OUTBOX_ERROR_CODE.SMTP_UNKNOWN_FAILURE,
    });
  });

  it('does not expose sensitive provider messages', () => {
    const result = classifySmtpFailure({
      responseCode: 550,

      message: 'Rejected user@example.com with secret token',

      response: 'Provider response containing private data',
    });

    expect(result).toEqual({
      kind: OUTBOX_FAILURE_KIND.PERMANENT,

      code: OUTBOX_ERROR_CODE.SMTP_PERMANENT_FAILURE,
    });

    expect(JSON.stringify(result)).not.toContain('user@example.com');
  });
});

describe('classifyOutboxFailure', () => {
  it('preserves typed permanent errors', () => {
    const error = new OutboxProcessingError(
      OUTBOX_FAILURE_KIND.PERMANENT,

      OUTBOX_ERROR_CODE.INVALID_EVENT_PAYLOAD,
    );

    expect(classifyOutboxFailure(error)).toEqual({
      kind: OUTBOX_FAILURE_KIND.PERMANENT,

      code: OUTBOX_ERROR_CODE.INVALID_EVENT_PAYLOAD,
    });
  });

  it('preserves typed infrastructure errors', () => {
    const error = new OutboxProcessingError(
      OUTBOX_FAILURE_KIND.INFRASTRUCTURE,

      OUTBOX_ERROR_CODE.DATABASE_UNAVAILABLE,
    );

    expect(classifyOutboxFailure(error)).toEqual({
      kind: OUTBOX_FAILURE_KIND.INFRASTRUCTURE,

      code: OUTBOX_ERROR_CODE.DATABASE_UNAVAILABLE,
    });
  });

  it('treats unexpected application errors as infrastructure failures', () => {
    expect(classifyOutboxFailure(new Error('Unexpected failure'))).toEqual({
      kind: OUTBOX_FAILURE_KIND.INFRASTRUCTURE,

      code: OUTBOX_ERROR_CODE.UNKNOWN_PROCESSING_FAILURE,
    });
  });
});
