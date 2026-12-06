import { TOKEN_POLICY } from '../../token/constants/token.constants.js';

const BEARER_PATTERN =
  /^Bearer +([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$(?![\s\S])/i;

export function extractBearerToken(authorization: unknown): string | null {
  if (typeof authorization !== 'string') {
    return null;
  }

  if (authorization.length > TOKEN_POLICY.maximumTokenLength + 32) {
    return null;
  }

  const match = BEARER_PATTERN.exec(authorization);

  const token = match?.[1];

  if (!token || token.length > TOKEN_POLICY.maximumTokenLength) {
    return null;
  }

  return token;
}
