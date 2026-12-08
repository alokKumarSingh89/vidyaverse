import { Controller, Get, Header, Inject } from '@nestjs/common';

import { CurrentUser } from '../../authentication/decorators/current-user.decorator.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { AuthorizationService } from '../services/authorization.service.js';

import type {
  AuthorizationSnapshot,
  AuthenticationContext,
} from '../types/authorization.types.js';

@Controller('users/me')
export class AuthorizationController {
  constructor(
    @Inject(AuthorizationService)
    private readonly authorization: AuthorizationService,
  ) {}

  @Get('authorization')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async getAuthorization(
    @CurrentUser()
    principal: AuthenticatedPrincipal,
  ): Promise<AuthorizationSnapshot> {
    return this.authorization.resolve(principal.userId);
  }

  @Get('authentication-context')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async getAuthenticationContext(
    @CurrentUser()
    principal: AuthenticatedPrincipal,
  ): Promise<AuthenticationContext> {
    const snapshot = await this.authorization.resolve(principal.userId);

    return Object.freeze({
      userId: principal.userId,
      sessionId: principal.sessionId,
      permissions: Object.freeze([...snapshot.permissions]),
    });
  }
}
