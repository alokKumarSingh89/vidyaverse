import type { AccessSession, AdminPrincipal, LoginInput } from './auth.types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseLoginInput(value: unknown): LoginInput | null {
  if (!isRecord(value)) return null;

  if (Object.keys(value).some((key) => key !== 'email' && key !== 'password')) {
    return null;
  }

  const { email, password } = value;

  if (
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    email.length > 254 ||
    password.length === 0 ||
    password.length > 1024
  ) {
    return null;
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return null;
  }

  return {
    email: normalizedEmail,
    password,
  };
}

export function parseAccessSession(value: unknown): AccessSession | null {
  if (!isRecord(value)) return null;

  const { accessToken, expiresIn, tokenType } = value;

  if (
    typeof accessToken !== 'string' ||
    accessToken.length > 3800 ||
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(accessToken) ||
    tokenType !== 'Bearer' ||
    typeof expiresIn !== 'number' ||
    !Number.isSafeInteger(expiresIn) ||
    expiresIn < 1 ||
    expiresIn > 3600
  ) {
    return null;
  }

  return { accessToken, expiresIn };
}

export function parsePrincipal(value: unknown): AdminPrincipal | null {
  if (!isRecord(value)) return null;

  const { userId, sessionId, permissions } = value;

  if (
    typeof userId !== 'string' ||
    !UUID.test(userId) ||
    typeof sessionId !== 'string' ||
    !UUID.test(sessionId) ||
    !Array.isArray(permissions) ||
    permissions.length > 512 ||
    !permissions.every(
      (permission: unknown) =>
        typeof permission === 'string' &&
        permission.length <= 128 &&
        /^[a-z][a-z0-9._:-]*$/.test(permission),
    )
  ) {
    return null;
  }

  return {
    userId,
    sessionId,
    permissions: [...new Set<string>(permissions)].sort(),
  };
}
