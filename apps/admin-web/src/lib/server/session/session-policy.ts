export const SESSION_POLICY = {
  refreshAheadMs: 30_000,
  refreshLockMs: 30_000,
  refreshWaitMs: 12_000,
  refreshPollMs: 150,
  maximumSessionMs: 8 * 60 * 60 * 1000,
  deviceCookieSeconds: 365 * 24 * 60 * 60,
} as const;

export function sessionExpiration(session: {
  refreshExpiresAt: number;
  absoluteExpiresAt: number;
}): number {
  return Math.min(session.refreshExpiresAt, session.absoluteExpiresAt);
}

export function requiresRefresh(accessExpiresAt: number, now = Date.now()): boolean {
  return accessExpiresAt <= now + SESSION_POLICY.refreshAheadMs;
}

export function isSessionId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

export function isDeviceId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value)
  );
}
