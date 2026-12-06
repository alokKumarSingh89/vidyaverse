import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';

import { PassportStrategy } from '@nestjs/passport';

import { Strategy } from 'passport-custom';

import type { Request } from 'express';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { ACCESS_TOKEN_STRATEGY } from '../constants/authentication.constants.js';

import { AuthenticationService } from '../services/authentication.service.js';

import { extractBearerToken } from '../utils/bearer-token.util.js';

@Injectable()
export class AccessTokenStrategy extends PassportStrategy(
  Strategy,
  ACCESS_TOKEN_STRATEGY,
) {
  constructor(
    @Inject(AuthenticationService)
    private readonly authentication: AuthenticationService,
  ) {
    super();
  }

  async validate(request: Request): Promise<AuthenticatedPrincipal> {
    this.assertSingleAuthorizationHeader(request);

    const token = extractBearerToken(request.headers.authorization);

    if (!token) {
      throw new UnauthorizedException(
        'Missing or invalid authorization header',
      );
    }

    return this.authentication.authenticate(token);
  }

  private assertSingleAuthorizationHeader(request: Request): void {
    let authorizationCount = 0;

    for (let index = 0; index < request.rawHeaders.length; index += 2) {
      const headerName = request.rawHeaders[index];

      if (headerName?.toLowerCase() === 'authorization') {
        authorizationCount++;
      }
    }

    if (authorizationCount !== 1) {
      throw new UnauthorizedException(
        'Missing or invalid authorization header',
      );
    }
  }
}
