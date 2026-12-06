import { describe, expect, it } from 'vitest';

import { SESSION_POLICY } from '../constants/session.constants.js';

import {
  calculateRenewedExpiration,
  createSessionExpiration,
  isSessionExpired,
} from './session-expiration.util.js';

const DAY_MS = 24 * 60 * 60 * 1_000;

const NOW = new Date('2026-12-06T00:00:00.000Z');

function daysAfter(days: number): Date {
  return new Date(NOW.getTime() + days * DAY_MS);
}

describe('createSessionExpiration', () => {
  it('creates a seven-day inactivity deadline', () => {
    const session = createSessionExpiration(NOW);

    expect(session.expiresAt).toEqual(daysAfter(7));
  });

  it('creates a thirty-day absolute deadline', () => {
    const session = createSessionExpiration(NOW);

    expect(session.absoluteExpiresAt).toEqual(daysAfter(30));
  });

  it('keeps inactivity expiration within the absolute deadline', () => {
    const session = createSessionExpiration(NOW);

    expect(session.expiresAt.getTime()).toBeLessThanOrEqual(
      session.absoluteExpiresAt.getTime(),
    );
  });

  it('does not mutate the input date', () => {
    const input = new Date(NOW);

    const before = input.getTime();

    createSessionExpiration(input);

    expect(input.getTime()).toBe(before);
  });

  it('rejects an invalid timestamp', () => {
    expect(() => createSessionExpiration(new Date(Number.NaN))).toThrow(
      RangeError,
    );
  });
});

describe('isSessionExpired', () => {
  it('accepts an unexpired session', () => {
    const session = createSessionExpiration(NOW);

    expect(isSessionExpired(session, daysAfter(3))).toBe(false);
  });

  it('accepts a session immediately before expiration', () => {
    const session = createSessionExpiration(NOW);

    const beforeExpiration = new Date(session.expiresAt.getTime() - 1);

    expect(isSessionExpired(session, beforeExpiration)).toBe(false);
  });

  it('rejects a session at its exact inactivity deadline', () => {
    const session = createSessionExpiration(NOW);

    expect(isSessionExpired(session, session.expiresAt)).toBe(true);
  });

  it('rejects a session after inactivity expiration', () => {
    const session = createSessionExpiration(NOW);

    expect(isSessionExpired(session, daysAfter(8))).toBe(true);
  });

  it('rejects a session at absolute expiration', () => {
    expect(
      isSessionExpired(
        {
          expiresAt: daysAfter(31),

          absoluteExpiresAt: daysAfter(30),
        },

        daysAfter(30),
      ),
    ).toBe(true);
  });

  it('rejects invalid expiration timestamps', () => {
    expect(() =>
      isSessionExpired(
        {
          expiresAt: new Date(Number.NaN),

          absoluteExpiresAt: daysAfter(30),
        },

        NOW,
      ),
    ).toThrow(RangeError);
  });
});

describe('calculateRenewedExpiration', () => {
  it('extends the inactivity deadline after a valid refresh', () => {
    const session = createSessionExpiration(NOW);

    expect(calculateRenewedExpiration(session, daysAfter(5))).toEqual(
      daysAfter(12),
    );
  });

  it('does not extend the absolute expiration', () => {
    const session = {
      expiresAt: daysAfter(29),

      absoluteExpiresAt: daysAfter(30),
    };

    expect(calculateRenewedExpiration(session, daysAfter(28))).toEqual(
      daysAfter(30),
    );
  });

  it('rejects renewal of an inactivity-expired session', () => {
    const session = createSessionExpiration(NOW);

    expect(() => calculateRenewedExpiration(session, daysAfter(7))).toThrow(
      'Expired session cannot be renewed',
    );
  });

  it('rejects renewal at absolute expiration', () => {
    const session = {
      expiresAt: daysAfter(30),

      absoluteExpiresAt: daysAfter(30),
    };

    expect(() => calculateRenewedExpiration(session, daysAfter(30))).toThrow(
      'Expired session cannot be renewed',
    );
  });

  it('calculates expiration using the configured policy', () => {
    const session = createSessionExpiration(NOW);

    const refreshTime = daysAfter(2);

    const renewed = calculateRenewedExpiration(session, refreshTime);

    expect(renewed.getTime()).toBe(
      refreshTime.getTime() + SESSION_POLICY.inactivityTimeoutMs,
    );
  });

  it('does not mutate existing expiration dates', () => {
    const session = createSessionExpiration(NOW);

    const previousExpiration = session.expiresAt.getTime();

    const previousAbsoluteExpiration = session.absoluteExpiresAt.getTime();

    calculateRenewedExpiration(session, daysAfter(3));

    expect(session.expiresAt.getTime()).toBe(previousExpiration);

    expect(session.absoluteExpiresAt.getTime()).toBe(
      previousAbsoluteExpiration,
    );
  });
});
