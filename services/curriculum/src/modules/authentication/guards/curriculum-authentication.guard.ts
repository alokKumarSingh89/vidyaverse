import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';

import type { AuthenticatedPrincipal } from '../../authorization/types/authenticated-principal.types.js';

import { AuthenticationService } from '../services/authentication.service.js';

import { extractBearerToken, type AuthorizationHeaderRequest } from '../utils/bearer-token.util.js';

import { AUTHENTICATION_ERROR } from '../constants/authentication.constants.js';

interface AuthenticationRequest extends AuthorizationHeaderRequest {
  principal?: AuthenticatedPrincipal;
}

interface AuthenticationResponse {
  setHeader(name: string, value: string): void;
}

@Injectable()
export class CurriculumAuthenticationGuard implements CanActivate {
  constructor(
    @Inject(AuthenticationService)
    private readonly authentication: AuthenticationService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();

    const request = http.getRequest<AuthenticationRequest>();

    const response = http.getResponse<AuthenticationResponse>();

    delete request.principal;

    try {
      const token = extractBearerToken(request);

      if (!token) {
        throw new UnauthorizedException(AUTHENTICATION_ERROR.UNAUTHORIZED);
      }

      request.principal = await this.authentication.authenticate(token);

      return true;
    } catch (error: unknown) {
      if (error instanceof UnauthorizedException) {
        response.setHeader('WWW-Authenticate', 'Bearer realm="vidyaverse"');
      }

      throw error;
    }
  }
}
