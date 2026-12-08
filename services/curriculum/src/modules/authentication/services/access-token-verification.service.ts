import {
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import {
  createRemoteJWKSet,
  decodeProtectedHeader,
  errors,
  jwtVerify,
  type ProtectedHeaderParameters,
} from 'jose';

import {
  AUTHENTICATION_ERROR,
  AUTHENTICATION_POLICY,
} from '../constants/authentication.constants.js';

import {
  IDENTITY_AUTHENTICATION_OPTIONS,
  type IdentityAuthenticationOptions,
  type VerifiedAccessToken,
} from '../types/access-token.types.js';

import { resolveIdentityEndpoints } from '../utils/identity-endpoint.util.js';

import { validateAccessTokenClaims } from '../utils/access-token-claims.util.js';

@Injectable()
export class AccessTokenVerificationService {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;

  constructor(
    @Inject(IDENTITY_AUTHENTICATION_OPTIONS)
    private readonly options: IdentityAuthenticationOptions,
  ) {
    const endpoints = resolveIdentityEndpoints(options);

    this.jwks = createRemoteJWKSet(endpoints.jwks, {
      cacheMaxAge: AUTHENTICATION_POLICY.jwksCacheMaxAgeMs,

      cooldownDuration: AUTHENTICATION_POLICY.jwksCooldownDurationMs,

      timeoutDuration: AUTHENTICATION_POLICY.jwksTimeoutMs,
    });
  }

  async verify(token: string): Promise<VerifiedAccessToken> {
    const header = this.parseProtectedHeader(token);

    if (
      header.alg !== AUTHENTICATION_POLICY.algorithm ||
      typeof header.kid !== 'string' ||
      header.kid.length === 0 ||
      header.kid.length > 256 ||
      header.jku !== undefined ||
      header.jwk !== undefined ||
      header.x5u !== undefined
    ) {
      throw new UnauthorizedException(AUTHENTICATION_ERROR.UNAUTHORIZED);
    }

    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        algorithms: [AUTHENTICATION_POLICY.algorithm],

        issuer: this.options.issuer,

        audience: this.options.audience,

        clockTolerance: AUTHENTICATION_POLICY.clockToleranceSeconds,

        requiredClaims: ['sub', 'sid', 'jti', 'iss', 'aud', 'iat', 'exp'],
      });

      return validateAccessTokenClaims(payload, this.options);
    } catch (error: unknown) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof errors.JWTExpired ||
        error instanceof errors.JWTClaimValidationFailed ||
        error instanceof errors.JWTInvalid ||
        error instanceof errors.JWSInvalid ||
        error instanceof errors.JWSSignatureVerificationFailed ||
        error instanceof errors.JWKSNoMatchingKey ||
        error instanceof errors.JOSEAlgNotAllowed
      ) {
        throw new UnauthorizedException(AUTHENTICATION_ERROR.UNAUTHORIZED);
      }

      throw new ServiceUnavailableException(AUTHENTICATION_ERROR.UNAVAILABLE);
    }
  }

  private parseProtectedHeader(token: string): ProtectedHeaderParameters {
    if (
      typeof token !== 'string' ||
      token.length === 0 ||
      token.length > AUTHENTICATION_POLICY.maximumTokenLength ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$(?![\s\S])/.test(token)
    ) {
      throw new UnauthorizedException(AUTHENTICATION_ERROR.UNAUTHORIZED);
    }

    try {
      return decodeProtectedHeader(token);
    } catch {
      throw new UnauthorizedException(AUTHENTICATION_ERROR.UNAUTHORIZED);
    }
  }
}
