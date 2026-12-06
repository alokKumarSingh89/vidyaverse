import {
  createParamDecorator,
  type ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import type { AuthenticatedRequest } from '../types/authenticated-request.types.js';

export const CurrentUser = createParamDecorator(
  (
    _data: unknown,

    context: ExecutionContext,
  ): AuthenticatedPrincipal => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.user) {
      throw new UnauthorizedException('Authenticated principal is unavailable');
    }

    return request.user;
  },
);
