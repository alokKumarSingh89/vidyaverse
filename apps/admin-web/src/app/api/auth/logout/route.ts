import { authJson, validateAuthRequest } from '@/lib/server/auth-request';

import {
  getSessionId,
  legacyCookieName,
  sessionCookieName,
  sessionCookieOptions,
} from '@/lib/server/session';

import { logoutFromIdentity } from '@/lib/server/identity-client';

import { resolveSession } from '@/lib/server/session/session-manager';

import { deleteSession } from '@/lib/server/session/session-repository';

export async function POST(request: Request) {
  const rejected = validateAuthRequest(request);

  if (rejected) return rejected;

  try {
    const id = await getSessionId();

    if (id) {
      const session = await resolveSession(id);

      if (session) {
        await logoutFromIdentity(session.accessToken);
      }

      await deleteSession(id);
    }
  } catch {
    return authJson({ message: 'Could not revoke the session. Please retry.' }, 503);
  }

  const response = authJson({ status: 'SIGNED_OUT' }, 200);

  response.cookies.set(sessionCookieName(), '', sessionCookieOptions(0));

  response.cookies.set(legacyCookieName(), '', sessionCookieOptions(0));

  return response;
}
