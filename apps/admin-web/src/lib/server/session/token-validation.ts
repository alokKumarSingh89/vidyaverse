import { isRecord, parseAccessSession } from '@/lib/auth/validation';

import type { LoginTokenBundle, TokenBundle } from './session.types';

function parseFutureDate(value: unknown): number | null {
  if (typeof value !== 'string') return null;

  const timestamp = Date.parse(value);

  if (!Number.isFinite(timestamp) || timestamp <= Date.now()) {
    return null;
  }

  return timestamp;
}

export function parseTokenBundle(value: unknown): TokenBundle | null {
  if (!isRecord(value)) return null;

  const access = parseAccessSession(value);

  const refreshToken = value.refreshToken;

  const refreshTokenExpiresAt = parseFutureDate(value.refreshTokenExpiresAt);

  if (
    !access ||
    typeof refreshToken !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(refreshToken) ||
    refreshTokenExpiresAt === null
  ) {
    return null;
  }

  const decoded = Buffer.from(refreshToken, 'base64url');

  if (decoded.length !== 32 || decoded.toString('base64url') !== refreshToken) {
    return null;
  }

  return {
    ...access,
    refreshToken,
    refreshTokenExpiresAt,
  };
}

export function parseLoginTokenBundle(value: unknown): LoginTokenBundle | null {
  if (!isRecord(value) || !isRecord(value.session)) {
    return null;
  }

  const tokens = parseTokenBundle(value);

  const absoluteExpiresAt = parseFutureDate(value.session.absoluteExpiresAt);

  if (!tokens || absoluteExpiresAt === null) {
    return null;
  }

  return {
    ...tokens,
    absoluteExpiresAt,
  };
}
