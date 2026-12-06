import {
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { firstValueFrom, isObservable } from 'rxjs';

import type { Response } from 'express';

import {
  ACCESS_TOKEN_STRATEGY,
  BEARER_AUTHENTICATION_CHALLENGE,
  IS_PUBLIC_ROUTE,
} from '../constants/authentication.constants.js';

@Injectable()
export class AccessTokenGuard extends AuthGuard(ACCESS_TOKEN_STRATEGY) {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
  ) {
    super();
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_ROUTE,
      [context.getHandler(), context.getClass()],
    );

    if (isPublic === true) {
      return true;
    }

    try {
      const result = super.canActivate(context);

      return isObservable(result) ? await firstValueFrom(result) : await result;
    } catch (error: unknown) {
      if (error instanceof UnauthorizedException) {
        const response = context.switchToHttp().getResponse<Response>();

        response.setHeader('WWW-Authenticate', BEARER_AUTHENTICATION_CHALLENGE);
      }

      throw error;
    }
  }
}
