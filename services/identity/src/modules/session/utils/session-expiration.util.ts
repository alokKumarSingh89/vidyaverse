import { SESSION_POLICY } from '../constants/session.constants.js';

export interface SessionExpiration {
  expiresAt: Date;

  absoluteExpiresAt: Date;
}

export interface SessionValidity {
  expiresAt: Date;

  absoluteExpiresAt: Date;
}

function assertValidDate(value: Date): void {
  if (!Number.isFinite(value.getTime())) {
    throw new RangeError('Invalid session timestamp');
  }
}

export function createSessionExpiration(
  now: Date = new Date(),
): SessionExpiration {
  assertValidDate(now);

  const timestamp = now.getTime();

  const absoluteExpiresAt = new Date(
    timestamp + SESSION_POLICY.absoluteTimeoutMs,
  );

  const expiresAt = new Date(
    Math.min(
      timestamp + SESSION_POLICY.inactivityTimeoutMs,

      absoluteExpiresAt.getTime(),
    ),
  );

  assertValidDate(expiresAt);

  assertValidDate(absoluteExpiresAt);

  return {
    expiresAt,

    absoluteExpiresAt,
  };
}

export function isSessionExpired(
  session: SessionValidity,

  now: Date = new Date(),
): boolean {
  assertValidDate(now);

  assertValidDate(session.expiresAt);

  assertValidDate(session.absoluteExpiresAt);

  const timestamp = now.getTime();

  return (
    timestamp >= session.expiresAt.getTime() ||
    timestamp >= session.absoluteExpiresAt.getTime()
  );
}

export function calculateRenewedExpiration(
  session: SessionValidity,

  now: Date = new Date(),
): Date {
  if (isSessionExpired(session, now)) {
    throw new RangeError('Expired session cannot be renewed');
  }

  const expiresAt = new Date(
    Math.min(
      now.getTime() + SESSION_POLICY.inactivityTimeoutMs,

      session.absoluteExpiresAt.getTime(),
    ),
  );

  assertValidDate(expiresAt);

  return expiresAt;
}
