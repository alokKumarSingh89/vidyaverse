import { describe, expect, it } from 'vitest';

import { isDeviceId, isSessionId, requiresRefresh, sessionExpiration } from './session-policy';

describe('Admin session policy', () => {
  it('accepts a valid opaque session identifier', () => {
    expect(isSessionId('a'.repeat(64))).toBe(true);
  });

  it.each(['', null, undefined, 'a'.repeat(63), 'a'.repeat(65), 'z'.repeat(64), '../session'])(
    'rejects invalid session identifier %#',
    (value) => {
      expect(isSessionId(value)).toBe(false);
    },
  );

  it('accepts a UUID v4 device identifier', () => {
    expect(isDeviceId('10000000-0000-4000-8000-000000000001')).toBe(true);
  });

  it('rejects an invalid device identifier', () => {
    expect(isDeviceId('invalid')).toBe(false);
  });

  it('refreshes before access-token expiration', () => {
    expect(requiresRefresh(31000, 1000)).toBe(true);
  });

  it('does not refresh a sufficiently valid token', () => {
    expect(requiresRefresh(31001, 1000)).toBe(false);
  });

  it('refreshes an expired token', () => {
    expect(requiresRefresh(500, 1000)).toBe(true);
  });

  it('respects absolute session expiration', () => {
    expect(
      sessionExpiration({
        refreshExpiresAt: 5000,
        absoluteExpiresAt: 3000,
      }),
    ).toBe(3000);
  });

  it('respects refresh-token expiration', () => {
    expect(
      sessionExpiration({
        refreshExpiresAt: 3000,
        absoluteExpiresAt: 5000,
      }),
    ).toBe(3000);
  });
});
