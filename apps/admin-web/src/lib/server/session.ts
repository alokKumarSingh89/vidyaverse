import 'server-only';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { canAccessAdmin } from '@/lib/auth/permissions';

import { getAuthenticationContext } from './identity-client';
import { ServiceError } from './service-client';

export function sessionCookieName(): string {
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

export async function getAccessToken(): Promise<string | null> {
  const store = await cookies();

  return store.get(sessionCookieName())?.value ?? null;
}

export async function requireAdminSession() {
  const token = await getAccessToken();

  if (!token) {
    redirect('/login');
  }

  const principal = await getAuthenticationContext(token).catch((error: unknown) => {
    if (error instanceof ServiceError && (error.status === 401 || error.status === 403)) {
      return null;
    }

    throw error;
  });

  if (!principal) {
    redirect('/login');
  }

  if (!canAccessAdmin(principal.permissions)) {
    redirect('/login?reason=forbidden');
  }

  return { token, principal };
}
