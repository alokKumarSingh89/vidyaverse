import 'server-only';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { canAccessAdmin } from '@/lib/auth/permissions';

import { getAuthenticationContext } from './identity-client';

import { ServiceError } from './service-client';

import { resolveSession } from './session/session-manager';

import { deleteSession } from './session/session-repository';

import { isSessionId } from './session/session-policy';

export function sessionCookieName(): string {
  return process.env.NODE_ENV === 'production' ? '__Host-vv-admin-session' : 'vv-admin-session';
}

export function deviceCookieName(): string {
  return process.env.NODE_ENV === 'production' ? '__Host-vv-admin-device' : 'vv-admin-device';
}

export function legacyCookieName(): string {
  return process.env.NODE_ENV === 'production' ? '__Host-vv-admin-access' : 'vv-admin-access';
}

export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    maxAge,
  };
}

export async function getSessionId(): Promise<string | null> {
  const store = await cookies();

  const value = store.get(sessionCookieName())?.value;

  return isSessionId(value) ? value : null;
}

export async function getAccessToken(): Promise<string | null> {
  const id = await getSessionId();

  if (!id) return null;

  return (await resolveSession(id))?.accessToken ?? null;
}

export async function requireAdminSession() {
  const id = await getSessionId();

  if (!id) redirect('/login');

  const session = await resolveSession(id);

  if (!session) redirect('/login');

  const principal = await getAuthenticationContext(session.accessToken).catch((error: unknown) => {
    if (error instanceof ServiceError && [401, 403].includes(error.status)) {
      return null;
    }

    throw error;
  });

  if (
    !principal ||
    principal.userId !== session.userId ||
    principal.sessionId !== session.identitySessionId
  ) {
    await deleteSession(id);

    redirect('/login');
  }

  if (!canAccessAdmin(principal.permissions)) {
    await deleteSession(id);

    redirect('/login?reason=forbidden');
  }

  return {
    token: session.accessToken,
    principal,
  };
}
