import type { JWTPayload } from 'jose';

import { TOKEN_POLICY } from '../constants/token.constants.js';

import { InvalidAccessTokenError } from '../errors/invalid-access-token.error.js';

import type {
  AccessTokenClaims,
  AccessTokenOptions,
  AuthenticatedPrincipal,
} from '../types/access-token.types.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

function isUuidV4(value: unknown): value is string {
  return typeof value === 'string' && UUID_V4_PATTERN.test(value);
}

function isNumericDate(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function validateAccessTokenOptions(
  options: AccessTokenOptions,
): Readonly<AccessTokenOptions> {
  if (
    typeof options.issuer !== 'string' ||
    options.issuer.length === 0 ||
    options.issuer.length > TOKEN_POLICY.maximumIssuerLength ||
    /\s|\p{Cc}/u.test(options.issuer)
  ) {
    throw new Error('Invalid JWT issuer configuration');
  }

  if (
    typeof options.audience !== 'string' ||
    options.audience.length === 0 ||
    options.audience.length > TOKEN_POLICY.maximumAudienceLength ||
    /\s|\p{Cc}/u.test(options.audience)
  ) {
    throw new Error('Invalid JWT audience configuration');
  }

  return Object.freeze({
    issuer: options.issuer,
    audience: options.audience,
  });
}

export function validateAccessTokenClaims(
  payload: JWTPayload,
  options: AccessTokenOptions,
  now: number,
): AccessTokenClaims {
  const { sub, sid, jti, iss, aud, iat, exp } = payload;

  if (!isUuid(sub) || !isUuid(sid) || !isUuidV4(jti)) {
    throw new InvalidAccessTokenError();
  }

  if (iss !== options.issuer || aud !== options.audience) {
    throw new InvalidAccessTokenError();
  }

  if (!isNumericDate(iat) || !isNumericDate(exp)) {
    throw new InvalidAccessTokenError();
  }

  if (exp <= iat || exp - iat > TOKEN_POLICY.accessTokenTtlSeconds) {
    throw new InvalidAccessTokenError();
  }

  if (iat > now + TOKEN_POLICY.clockToleranceSeconds) {
    throw new InvalidAccessTokenError();
  }

  if (exp <= now - TOKEN_POLICY.clockToleranceSeconds) {
    throw new InvalidAccessTokenError();
  }

  return Object.freeze({
    sub,
    sid,
    jti,
    iss,
    aud,
    iat,
    exp,
  });
}

export function toAuthenticatedPrincipal(
  claims: AccessTokenClaims,
): AuthenticatedPrincipal {
  return Object.freeze({
    userId: claims.sub,
    sessionId: claims.sid,
    tokenId: claims.jti,
    issuedAt: claims.iat,
    expiresAt: claims.exp,
  });
}
