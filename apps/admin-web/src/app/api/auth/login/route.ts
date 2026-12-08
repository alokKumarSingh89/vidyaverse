import { canAccessAdmin } from '@/lib/auth/permissions';
import { parseLoginInput } from '@/lib/auth/validation';

import { authJson, readAuthBody, validateAuthRequest } from '@/lib/server/auth-request';

import {
  getAuthenticationContext,
  loginToIdentity,
  logoutFromIdentity,
} from '@/lib/server/identity-client';

import { sessionCookieName, sessionCookieOptions } from '@/lib/server/session';

import { ServiceError } from '@/lib/server/service-client';

export async function POST(request: Request) {
  const rejected = validateAuthRequest(request);

  if (rejected) return rejected;

  const input = parseLoginInput(await readAuthBody(request).catch(() => null));

  if (!input) {
    return authJson({ message: 'Invalid login details' }, 400);
  }

  let issuedToken: string | undefined;

  try {
    const session = await loginToIdentity(input);

    issuedToken = session.accessToken;

    const principal = await getAuthenticationContext(session.accessToken);

    if (!canAccessAdmin(principal.permissions)) {
      await logoutFromIdentity(session.accessToken).catch(() => undefined);

      return authJson({ message: 'Administration access is not permitted' }, 403);
    }

    const response = authJson({ status: 'AUTHENTICATED' }, 200);

    response.cookies.set(
      sessionCookieName(),
      session.accessToken,
      sessionCookieOptions(session.expiresIn),
    );

    return response;
  } catch (error) {
    if (issuedToken) {
      await logoutFromIdentity(issuedToken).catch(() => undefined);
    }

    if (error instanceof ServiceError) {
      if (error.status === 401 || error.status === 400) {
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
