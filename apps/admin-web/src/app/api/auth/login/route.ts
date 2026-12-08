import { randomUUID } from 'node:crypto';

import { cookies } from 'next/headers';

import { canAccessAdmin } from '@/lib/auth/permissions';

import { parseLoginInput } from '@/lib/auth/validation';

import { authJson, readAuthBody, validateAuthRequest } from '@/lib/server/auth-request';

import {
  getAuthenticationContext,
  loginToIdentity,
  logoutFromIdentity,
} from '@/lib/server/identity-client';

import {
  deviceCookieName,
  getSessionId,
  legacyCookieName,
  sessionCookieName,
  sessionCookieOptions,
} from '@/lib/server/session';

import { createSession, deleteSession, readSession } from '@/lib/server/session/session-repository';

import { isDeviceId, sessionExpiration, SESSION_POLICY } from '@/lib/server/session/session-policy';

import type { StoredAdminSession } from '@/lib/server/session/session.types';

import { ServiceError } from '@/lib/server/service-client';

export async function POST(request: Request) {
  const rejected = validateAuthRequest(request);

  if (rejected) return rejected;

  const input = parseLoginInput(await readAuthBody(request).catch(() => null));

  if (!input) {
    return authJson({ message: 'Invalid login details' }, 400);
  }

  let issuedToken: string | undefined;
  let createdId: string | undefined;

  try {
    const store = await cookies();

    const existingDevice = store.get(deviceCookieName())?.value;

    const deviceId = isDeviceId(existingDevice) ? existingDevice : randomUUID();

    const startedAt = Date.now();

    const tokens = await loginToIdentity(input, deviceId);

    issuedToken = tokens.accessToken;

    const principal = await getAuthenticationContext(tokens.accessToken);

    if (!canAccessAdmin(principal.permissions)) {
      await logoutFromIdentity(tokens.accessToken).catch(() => undefined);

      return authJson({ message: 'Administration access is not permitted' }, 403);
    }

    const previousId = await getSessionId();

    if (previousId) {
      const previous = await readSession(previousId);

      if (previous) {
        await deleteSession(previousId);

        await logoutFromIdentity(previous.session.accessToken).catch(() => undefined);
      }
    }

    const session: StoredAdminSession = {
      accessToken: tokens.accessToken,
      accessExpiresAt: startedAt + tokens.expiresIn * 1000,
      refreshToken: tokens.refreshToken,
      refreshExpiresAt: tokens.refreshTokenExpiresAt,
      absoluteExpiresAt: Math.min(
        tokens.absoluteExpiresAt,
        startedAt + SESSION_POLICY.maximumSessionMs,
      ),
      userId: principal.userId,
      identitySessionId: principal.sessionId,
    };

    createdId = await createSession(session);

    const maxAge = Math.floor((sessionExpiration(session) - Date.now()) / 1000);

    const response = authJson({ status: 'AUTHENTICATED' }, 200);

    response.cookies.set(sessionCookieName(), createdId, sessionCookieOptions(maxAge));

    response.cookies.set(
      deviceCookieName(),
      deviceId,
      sessionCookieOptions(SESSION_POLICY.deviceCookieSeconds),
    );

    response.cookies.set(legacyCookieName(), '', sessionCookieOptions(0));

    return response;
  } catch (error) {
    if (createdId) {
      await deleteSession(createdId).catch(() => undefined);
    }

    if (issuedToken) {
      await logoutFromIdentity(issuedToken).catch(() => undefined);
    }

    if (error instanceof ServiceError) {
      if ([400, 401].includes(error.status)) {
        return authJson({ message: 'Invalid email or password' }, 401);
      }

      if (error.status === 429) {
        return authJson({ message: 'Too many attempts. Try again later.' }, 429);
      }

      if (error.status === 403) {
        return authJson({ message: 'Administration access is not permitted' }, 403);
      }
    }

    return authJson({ message: 'Authentication temporarily unavailable' }, 503);
  }
}
