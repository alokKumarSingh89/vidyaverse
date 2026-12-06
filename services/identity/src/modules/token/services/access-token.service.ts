import { randomUUID } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';

import { errors, jwtVerify, SignJWT } from 'jose';

import { TOKEN_POLICY } from '../constants/token.constants.js';
import { decodeAccessTokenHeader } from '../utils/jwt-header.util.js';
import { InvalidAccessTokenError } from '../errors/invalid-access-token.error.js';

import {
  SIGNING_KEY_PROVIDER,
  type SigningKeyProvider,
} from '../providers/signing-key.provider.js';

import {
  ACCESS_TOKEN_OPTIONS,
  type AccessTokenOptions,
  type AuthenticatedPrincipal,
  type IssueAccessTokenInput,
  type IssuedAccessToken,
} from '../types/access-token.types.js';

import {
  isUuid,
  toAuthenticatedPrincipal,
  validateAccessTokenClaims,
  validateAccessTokenOptions,
} from '../utils/access-token-claims.util.js';

const KEY_ID_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const COMPACT_JWT_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

const ALLOWED_HEADER_FIELDS = new Set(['alg', 'typ', 'kid']);

@Injectable()
export class AccessTokenService {
  private readonly options: Readonly<AccessTokenOptions>;

  constructor(
    @Inject(SIGNING_KEY_PROVIDER)
    private readonly signingKeys: SigningKeyProvider,

    @Inject(ACCESS_TOKEN_OPTIONS)
    options: AccessTokenOptions,
  ) {
    this.options = validateAccessTokenOptions(options);
  }

  async issue(input: IssueAccessTokenInput): Promise<IssuedAccessToken> {
    if (!isUuid(input.userId) || !isUuid(input.sessionId)) {
      throw new RangeError('Invalid access token issuance input');
    }

    const signingKey = this.signingKeys.getActiveSigningKey();

    if (
      signingKey.algorithm !== TOKEN_POLICY.algorithm ||
      !KEY_ID_PATTERN.test(signingKey.keyId)
    ) {
      throw new Error('Invalid active signing key configuration');
    }

    const issuedAt = Math.floor(Date.now() / 1000);

    const expiresAt = issuedAt + TOKEN_POLICY.accessTokenTtlSeconds;

    const accessToken = await new SignJWT({
      sid: input.sessionId,
    })
      .setProtectedHeader({
        alg: TOKEN_POLICY.algorithm,
        typ: TOKEN_POLICY.accessTokenType,
        kid: signingKey.keyId,
      })
      .setSubject(input.userId)
      .setIssuer(this.options.issuer)
      .setAudience(this.options.audience)
      .setJti(randomUUID())
      .setIssuedAt(issuedAt)
      .setExpirationTime(expiresAt)
      .sign(signingKey.privateKey);

    if (accessToken.length > TOKEN_POLICY.maximumTokenLength) {
      throw new Error('Issued access token exceeds size policy');
    }

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: TOKEN_POLICY.accessTokenTtlSeconds,
    };
  }

  async verify(token: string): Promise<AuthenticatedPrincipal> {
    this.assertTokenFormat(token);

    try {
      const header = decodeAccessTokenHeader(token);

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

      const verificationKey = this.signingKeys.getVerificationKey(header.kid);

      if (
        verificationKey === null ||
        verificationKey.keyId !== header.kid ||
        verificationKey.algorithm !== TOKEN_POLICY.algorithm
      ) {
        throw new InvalidAccessTokenError();
      }

      const currentDate = new Date();

      const { payload } = await jwtVerify(token, verificationKey.publicKey, {
        algorithms: [TOKEN_POLICY.algorithm],

        issuer: this.options.issuer,

        audience: this.options.audience,

        typ: TOKEN_POLICY.accessTokenType,

        clockTolerance: TOKEN_POLICY.clockToleranceSeconds,

        maxTokenAge: TOKEN_POLICY.accessTokenTtlSeconds,

        currentDate,

        requiredClaims: ['sub', 'sid', 'jti', 'iss', 'aud', 'iat', 'exp'],
      });

      const claims = validateAccessTokenClaims(
        payload,
        this.options,
        Math.floor(currentDate.getTime() / 1000),
      );

      return toAuthenticatedPrincipal(claims);
    } catch (error: unknown) {
      if (
        error instanceof InvalidAccessTokenError ||
        error instanceof errors.JOSEError
      ) {
        throw new InvalidAccessTokenError();
      }

      // Unexpected provider, configuration or
      // programming failures must not be hidden
      // as invalid user credentials.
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
