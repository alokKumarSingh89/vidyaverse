import { authJson, validateAuthRequest } from '@/lib/server/auth-request';

import { getAccessToken, sessionCookieName, sessionCookieOptions } from '@/lib/server/session';

import { logoutFromIdentity } from '@/lib/server/identity-client';

export async function POST(request: Request) {
  const rejected = validateAuthRequest(request);

  if (rejected) return rejected;

  const token = await getAccessToken();

  try {
    if (token) {
      await logoutFromIdentity(token);
    }
  } catch {
    return authJson(
      {
        message: 'Could not revoke the session. Please retry.',
      },
      503,
    );
  }

  const response = authJson({ status: 'SIGNED_OUT' }, 200);

  response.cookies.set(sessionCookieName(), '', sessionCookieOptions(0));

  return response;
}
