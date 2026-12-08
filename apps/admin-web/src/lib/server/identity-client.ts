import 'server-only';

import { randomUUID } from 'node:crypto';

import type { AccessSession, AdminPrincipal, LoginInput } from '@/lib/auth/auth.types';

import { parseAccessSession, parsePrincipal } from '@/lib/auth/validation';

import { readServiceJson, serviceRequest, ServiceError } from './service-client';

export async function loginToIdentity(input: LoginInput): Promise<AccessSession> {
  const response = await serviceRequest('identity', '/api/v1/auth/login', {
    method: 'POST',
    body: {
      ...input,
      clientId: randomUUID(),
      clientType: 'WEB',
      deviceName: 'VidyaVerse Admin',
    },
  });

  const result = parseAccessSession(await readServiceJson(response, 16384));

  if (!result) {
    throw new ServiceError(503);
  }

  return result;
}

export async function getAuthenticationContext(token: string): Promise<AdminPrincipal> {
  const response = await serviceRequest('identity', '/api/v1/users/me/authentication-context', {
    token,
  });

  const principal = parsePrincipal(await readServiceJson(response, 65536));

  if (!principal) {
    throw new ServiceError(503);
  }

  return principal;
}

export async function logoutFromIdentity(token: string): Promise<void> {
  const response = await serviceRequest('identity', '/api/v1/auth/logout', {
    method: 'POST',
    token,
    body: {},
  });

  await response.body?.cancel().catch(() => undefined);

  if (!response.ok && response.status !== 401) {
    throw new ServiceError(response.status);
  }
}
