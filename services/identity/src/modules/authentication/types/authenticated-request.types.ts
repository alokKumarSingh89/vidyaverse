import type { Request } from 'express';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

export type AuthenticatedRequest = Request & {
  user?: AuthenticatedPrincipal;
};
