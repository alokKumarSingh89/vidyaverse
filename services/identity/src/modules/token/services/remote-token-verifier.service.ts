import { Inject, Injectable } from '@nestjs/common';

import {
  createRemoteJWKSet,
  decodeProtectedHeader,
  errors,
  jwtVerify,
} from 'jose';

import { JWKS_POLICY } from '../constants/jwks.constants.js';

import { TOKEN_POLICY } from '../constants/token.constants.js';

import { InvalidAccessTokenError } from '../errors/invalid-access-token.error.js';

import type {
  AuthenticatedPrincipal,
  AccessTokenOptions,
} from '../types/access-token.types.js';

import {
  REMOTE_TOKEN_VERIFIER_OPTIONS,
  type RemoteTokenVerifierOptions,
} from '../types/jwks.types.js';

import {
  toAuthenticatedPrincipal,
  validateAccessTokenClaims,
  validateAccessTokenOptions,
} from '../utils/access-token-claims.util.js';

const KEY_ID_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const COMPACT_JWT_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

const ALLOWED_HEADER_FIELDS = new Set(['alg', 'typ', 'kid']);

function validateJwksUrl(options: RemoteTokenVerifierOptions): URL {
  const url = new URL(options.jwksUrl);

  if (url.username || url.password || url.search || url.hash) {
    throw new Error('Invalid JWKS endpoint configuration');
  }

  if (url.pathname !== JWKS_POLICY.endpoint) {
    throw new Error('Unexpected JWKS endpoint path');
  }

  const isLoopback =
    url.hostname === 'localhost' ||
    url.hostname === '127.0.0.1' ||
    url.hostname === '[::1]';

  const insecureLoopbackAllowed =
    options.allowInsecureLoopback === true &&
    (process.env.NODE_ENV === 'test' ||
      process.env.NODE_ENV === 'development') &&
    isLoopback &&
    url.protocol === 'http:';

  if (url.protocol !== 'https:' && !insecureLoopbackAllowed) {
    throw new Error('JWKS endpoint must use HTTPS');
  }

  return url;
}

@Injectable()
export class RemoteTokenVerifierService {
  private readonly options: Readonly<AccessTokenOptions>;

  private readonly remoteKeys: ReturnType<typeof createRemoteJWKSet>;

  constructor(
    @Inject(REMOTE_TOKEN_VERIFIER_OPTIONS)
    options: RemoteTokenVerifierOptions,
  ) {
    this.options = validateAccessTokenOptions(options);

    const jwksUrl = validateJwksUrl(options);

    this.remoteKeys = createRemoteJWKSet(jwksUrl, {
      cacheMaxAge: JWKS_POLICY.remoteCacheMaxAgeMs,

      cooldownDuration: JWKS_POLICY.remoteCooldownDurationMs,

      timeoutDuration: JWKS_POLICY.remoteTimeoutDurationMs,
    });
  }

  async verify(token: string): Promise<AuthenticatedPrincipal> {
    this.assertTokenFormat(token);

    try {
      const header = decodeProtectedHeader(token);

      if (
        header.alg !== TOKEN_POLICY.algorithm ||
        header.typ !== TOKEN_POLICY.accessTokenType ||
        typeof header.kid !== 'string' ||
        !KEY_ID_PATTERN.test(header.kid)
      ) {
        throw new InvalidAccessTokenError();
      }

      if (
        Object.keys(header).some((field) => !ALLOWED_HEADER_FIELDS.has(field))
      ) {
        throw new InvalidAccessTokenError();
      }

      const currentDate = new Date();

      const { payload } = await jwtVerify(
        token,

        this.remoteKeys,

        {
          algorithms: [TOKEN_POLICY.algorithm],

          issuer: this.options.issuer,

          audience: this.options.audience,

          typ: TOKEN_POLICY.accessTokenType,

          clockTolerance: TOKEN_POLICY.clockToleranceSeconds,

          maxTokenAge: TOKEN_POLICY.accessTokenTtlSeconds,

          currentDate,

          requiredClaims: ['sub', 'sid', 'jti', 'iss', 'aud', 'iat', 'exp'],
        },
      );

      const claims = validateAccessTokenClaims(
        payload,
        this.options,
        Math.floor(currentDate.getTime() / 1000),
      );

      return toAuthenticatedPrincipal(claims);
    } catch (error: unknown) {
      if (
        error instanceof InvalidAccessTokenError ||
        error instanceof errors.JWTExpired ||
        error instanceof errors.JWTClaimValidationFailed ||
        error instanceof errors.JWTInvalid ||
        error instanceof errors.JWSInvalid ||
        error instanceof errors.JWSSignatureVerificationFailed ||
        error instanceof errors.JOSEAlgNotAllowed ||
        error instanceof errors.JWKSNoMatchingKey
      ) {
        throw new InvalidAccessTokenError();
      }

      // Network failures, JWKS timeouts,
      // malformed key sets and unexpected
      // configuration failures remain
      // distinguishable from invalid credentials.
      throw error;
    }
  }

  private assertTokenFormat(token: unknown): asserts token is string {
    if (
      typeof token !== 'string' ||
      token.length === 0 ||
      token.length > TOKEN_POLICY.maximumTokenLength ||
      !COMPACT_JWT_PATTERN.test(token)
    ) {
      throw new InvalidAccessTokenError();
    }
  }
}
