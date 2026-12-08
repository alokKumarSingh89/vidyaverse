import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { AuthenticatedRequest } from '../types/authenticated-principal.types.js';

import { requireAuthenticatedPrincipal } from '../utils/authenticated-principal.util.js';

export const CurrentPrincipal = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    return requireAuthenticatedPrincipal(request);
  },
);
