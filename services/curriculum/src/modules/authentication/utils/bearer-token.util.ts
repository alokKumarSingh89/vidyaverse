import { AUTHENTICATION_POLICY } from '../constants/authentication.constants.js';

const BEARER_PATTERN = /^Bearer +([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$(?![\s\S])/i;

export interface AuthorizationHeaderRequest {
  readonly rawHeaders: readonly string[];

  readonly headers: {
    readonly authorization?: unknown;
  };
}

export function extractBearerToken(request: AuthorizationHeaderRequest): string | null {
  let authorizationCount = 0;

  for (let index = 0; index < request.rawHeaders.length; index += 2) {
    if (request.rawHeaders[index]?.toLowerCase() === 'authorization') {
      authorizationCount++;
    }
  }

  if (authorizationCount !== 1) {
    return null;
  }

  const authorization = request.headers.authorization;

  if (
    typeof authorization !== 'string' ||
    authorization.length > AUTHENTICATION_POLICY.maximumTokenLength + 32
  ) {
    return null;
  }

  const token = BEARER_PATTERN.exec(authorization)?.[1];

  if (!token || token.length > AUTHENTICATION_POLICY.maximumTokenLength) {
    return null;
  }

  return token;
}
