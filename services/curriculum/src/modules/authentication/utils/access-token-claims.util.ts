import { UnauthorizedException } from '@nestjs/common';

import type { JWTPayload } from 'jose';

import {
  AUTHENTICATION_ERROR,
  AUTHENTICATION_POLICY,
} from '../constants/authentication.constants.js';

import type {
  IdentityAuthenticationOptions,
  VerifiedAccessToken,
} from '../types/access-token.types.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

function isUuidV4(value: unknown): value is string {
  return typeof value === 'string' && UUID_V4_PATTERN.test(value);
}

function isNumericDate(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function validateAccessTokenClaims(
  payload: JWTPayload,
  options: IdentityAuthenticationOptions,
  now = Math.floor(Date.now() / 1000),
): VerifiedAccessToken {
  const { sub, sid, jti, iss, aud, iat, exp } = payload;

  const tolerance = AUTHENTICATION_POLICY.clockToleranceSeconds;

  if (
    !isUuid(sub) ||
    !isUuid(sid) ||
    !isUuidV4(jti) ||
    iss !== options.issuer ||
    aud !== options.audience ||
    !isNumericDate(iat) ||
    !isNumericDate(exp) ||
    exp <= iat ||
    exp - iat > options.accessTokenTtlSeconds ||
    iat > now + tolerance ||
    exp <= now - tolerance
  ) {
    throw new UnauthorizedException(AUTHENTICATION_ERROR.UNAUTHORIZED);
  }

  return Object.freeze({
    userId: sub.toLowerCase(),

    sessionId: sid.toLowerCase(),

    tokenId: jti.toLowerCase(),

    issuedAt: iat,

    expiresAt: exp,
  });
}
