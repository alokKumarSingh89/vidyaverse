import 'server-only';

import type { AdminPrincipal, LoginInput } from '@/lib/auth/auth.types';

import { parsePrincipal } from '@/lib/auth/validation';

import { parseLoginTokenBundle, parseTokenBundle } from './session/token-validation';

import type { LoginTokenBundle, TokenBundle } from './session/session.types';

import { readServiceJson, serviceRequest, ServiceError } from './service-client';

export async function loginToIdentity(
  input: LoginInput,
  clientId: string,
): Promise<LoginTokenBundle> {
  const response = await serviceRequest('identity', '/api/v1/auth/login', {
    method: 'POST',
    body: {
      ...input,
      clientId,
      clientType: 'WEB',
      deviceName: 'VidyaVerse Admin',
    },
  });

  const result = parseLoginTokenBundle(await readServiceJson(response, 16384));

  if (!result) throw new ServiceError(503);

  return result;
}

export async function refreshFromIdentity(refreshToken: string): Promise<TokenBundle> {
  const response = await serviceRequest('identity', '/api/v1/auth/refresh', {
    method: 'POST',
    body: { refreshToken },
  });

  const result = parseTokenBundle(await readServiceJson(response, 16384));

  if (!result) throw new ServiceError(503);

  return result;
}

export async function getAuthenticationContext(token: string): Promise<AdminPrincipal> {
  const response = await serviceRequest('identity', '/api/v1/users/me/authentication-context', {
    token,
  });

  const principal = parsePrincipal(await readServiceJson(response, 65536));

  if (!principal) throw new ServiceError(503);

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
