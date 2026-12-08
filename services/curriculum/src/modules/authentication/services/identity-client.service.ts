import {
  ForbiddenException,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import {
  AUTHENTICATION_ERROR,
  AUTHENTICATION_POLICY,
} from '../constants/authentication.constants.js';

import {
  IDENTITY_AUTHENTICATION_OPTIONS,
  type IdentityAuthenticationOptions,
  type VerifiedAccessToken,
} from '../types/access-token.types.js';

import type { AuthenticatedPrincipal } from '../../authorization/types/authenticated-principal.types.js';

import { resolveIdentityEndpoints } from '../utils/identity-endpoint.util.js';

import { validateIdentityContext } from '../utils/identity-context.util.js';

import { readBoundedJson } from '../utils/bounded-json.util.js';

@Injectable()
export class IdentityClientService {
  private readonly endpoint: URL;

  constructor(
    @Inject(IDENTITY_AUTHENTICATION_OPTIONS)
    options: IdentityAuthenticationOptions,
  ) {
    this.endpoint = resolveIdentityEndpoints(options).authenticationContext;
  }

  async resolveAuthenticationContext(
    accessToken: string,
    verifiedToken: VerifiedAccessToken,
  ): Promise<AuthenticatedPrincipal> {
    try {
      const response = await fetch(this.endpoint, {
        method: 'GET',

        headers: {
          Authorization: `Bearer ${accessToken}`,

          Accept: 'application/json',

          'Cache-Control': 'no-store',
        },

        redirect: 'error',

        cache: 'no-store',

        signal: AbortSignal.timeout(AUTHENTICATION_POLICY.identityTimeoutMs),
      });

      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined);

        if (response.status === 401) {
          throw new UnauthorizedException(AUTHENTICATION_ERROR.UNAUTHORIZED);
        }

        if (response.status === 403) {
          throw new ForbiddenException(AUTHENTICATION_ERROR.FORBIDDEN);
        }

        throw new ServiceUnavailableException(AUTHENTICATION_ERROR.UNAVAILABLE);
      }

      if (response.status !== 200) {
        await response.body?.cancel().catch(() => undefined);

        throw new ServiceUnavailableException(AUTHENTICATION_ERROR.UNAVAILABLE);
      }

      const context = await readBoundedJson(response, AUTHENTICATION_POLICY.maximumContextBytes);

      return validateIdentityContext(context, verifiedToken);
    } catch (error: unknown) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof ForbiddenException ||
        error instanceof ServiceUnavailableException
      ) {
        throw error;
      }

      throw new ServiceUnavailableException(AUTHENTICATION_ERROR.UNAVAILABLE);
    }
  }
}
