import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { SessionService } from '../../session/services/session.service.js';

import { InvalidAccessTokenError } from '../../token/errors/invalid-access-token.error.js';

import { AccessTokenService } from '../../token/services/access-token.service.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

@Injectable()
export class AuthenticationService {
  private readonly logger = new Logger(AuthenticationService.name);

  constructor(
    @Inject(AccessTokenService)
    private readonly accessTokens: AccessTokenService,

    @Inject(SessionService)
    private readonly sessions: SessionService,
  ) {}

  async authenticate(token: string): Promise<AuthenticatedPrincipal> {
    const principal = await this.verifyAccessToken(token);

    await this.validateSession(principal);

    return principal;
  }

  private async verifyAccessToken(
    token: string,
  ): Promise<AuthenticatedPrincipal> {
    try {
      return await this.accessTokens.verify(token);
    } catch (error: unknown) {
      if (error instanceof InvalidAccessTokenError) {
        throw new UnauthorizedException('Invalid or expired access token');
      }

      this.logger.error('ACCESS_TOKEN_VERIFICATION_UNAVAILABLE');

      throw new ServiceUnavailableException(
        'Authentication temporarily unavailable',
      );
    }
  }

  private async validateSession(
    principal: AuthenticatedPrincipal,
  ): Promise<void> {
    try {
      await this.sessions.requireActiveSession({
        userId: principal.userId,

        sessionId: principal.sessionId,
      });
    } catch (error: unknown) {
      if (error instanceof UnauthorizedException) {
        throw new UnauthorizedException('Invalid or expired session');
      }

      this.logger.error('SESSION_VALIDATION_UNAVAILABLE');

      throw new ServiceUnavailableException(
        'Authentication temporarily unavailable',
      );
    }
  }
}
