import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { UserStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { SessionService } from '../../session/services/session.service.js';

import { AccessTokenService } from '../../token/services/access-token.service.js';

import { RefreshTokenIssuanceService } from '../../refresh-token/services/refresh-token-issuance.service.js';

import { LOGIN_POLICY } from '../constants/login.constants.js';

import type {
  LoginInput,
  LoginResult,
  VerifiedCredentials,
} from '../types/login.types.js';

import { CredentialVerificationService } from './credential-verification.service.js';

@Injectable()
export class LoginService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(CredentialVerificationService)
    private readonly credentials: CredentialVerificationService,

    @Inject(SessionService)
    private readonly sessions: SessionService,

    @Inject(AccessTokenService)
    private readonly accessTokens: AccessTokenService,

    @Inject(RefreshTokenIssuanceService)
    private readonly refreshTokens: RefreshTokenIssuanceService,
  ) {}

  async login(input: LoginInput): Promise<LoginResult> {
    // Expensive Argon2 verification happens
    // outside the database transaction.

    const verified = await this.credentials.verify({
      email: input.email,

      password: input.password,
    });

    return this.prisma.$transaction(
      (tx) =>
        this.loginWithinTransaction(
          tx,

          input,

          verified,
        ),

      {
        maxWait: LOGIN_POLICY.transactionMaxWaitMs,

        timeout: LOGIN_POLICY.transactionTimeoutMs,
      },
    );
  }

  private async loginWithinTransaction(
    tx: Prisma.TransactionClient,

    input: LoginInput,

    verified: VerifiedCredentials,
  ): Promise<LoginResult> {
    const lockedUsers = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id
        FROM users
        WHERE id = ${verified.userId}::uuid
          AND NOT EXISTS (
            SELECT 1
            FROM child_profiles cp
            WHERE cp.user_id = users.id
          )
        FOR UPDATE
      `;

    if (lockedUsers.length !== 1) {
      throw this.invalidCredentials();
    }

    const user = await tx.user.findUnique({
      where: {
        id: verified.userId,
      },

      select: {
        id: true,

        email: true,

        displayName: true,

        status: true,

        authVersion: true,

        emailVerifiedAt: true,
      },
    });

    if (
      !user ||
      user.status !== UserStatus.ACTIVE ||
      user.authVersion !== verified.authVersion ||
      user.emailVerifiedAt === null ||
      user.email !== input.email.trim().toLowerCase()
    ) {
      throw this.invalidCredentials();
    }

    // Lock and recheck credentials to prevent
    // login with a password changed during
    // the initial Argon2 verification.

    const credentials = await tx.$queryRaw<
      Array<{
        id: string;

        passwordHash: string;

        passwordChangedAt: Date;
      }>
    >`
        SELECT
          id,
          password_hash AS "passwordHash",
          password_changed_at
            AS "passwordChangedAt"
        FROM credentials
        WHERE id = ${verified.credentialId}::uuid
          AND user_id = ${verified.userId}::uuid
        FOR UPDATE
      `;

    const credential = credentials[0];

    if (
      !credential ||
      credential.passwordHash !== verified.passwordHash ||
      credential.passwordChangedAt.getTime() !==
        verified.passwordChangedAt.getTime()
    ) {
      throw this.invalidCredentials();
    }

    const { session } = await this.createSession(
      tx,

      input,

      verified.userId,
    );

    const refreshToken = await this.refreshTokens.issueInitialToken(
      {
        userId: user.id,

        sessionId: session.id,
      },

      tx,
    );

    const accessToken = await this.accessTokens.issue({
      userId: user.id,

      sessionId: session.id,
    });

    return {
      user: {
        id: user.id,

        email: user.email,

        displayName: user.displayName,
      },

      session: {
        id: session.id,

        deviceId: session.deviceId,

        expiresAt: session.expiresAt.toISOString(),

        absoluteExpiresAt: session.absoluteExpiresAt.toISOString(),
      },

      accessToken: accessToken.accessToken,

      tokenType: accessToken.tokenType,

      expiresIn: accessToken.expiresIn,

      refreshToken: refreshToken.refreshToken,

      refreshTokenExpiresAt: refreshToken.expiresAt.toISOString(),
    };
  }

  private async createSession(
    tx: Prisma.TransactionClient,

    input: LoginInput,

    userId: string,
  ) {
    try {
      return await this.sessions.createSession(
        {
          userId,

          clientId: input.clientId,

          clientType: input.clientType,

          displayName: input.deviceName,
        },

        tx,
      );
    } catch (error) {
      if (
        error instanceof ForbiddenException ||
        error instanceof UnauthorizedException
      ) {
        throw this.invalidCredentials();
      }

      throw error;
    }
  }

  private invalidCredentials(): UnauthorizedException {
    return new UnauthorizedException(LOGIN_POLICY.invalidCredentialsMessage);
  }
}
