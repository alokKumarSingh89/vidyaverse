import { randomUUID } from 'node:crypto';

import { UnauthorizedException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ClientType, UserStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { SessionService } from '../../session/services/session.service.js';

import type { AccessTokenService } from '../../token/services/access-token.service.js';

import type { RefreshTokenIssuanceService } from '../../refresh-token/services/refresh-token-issuance.service.js';

import type { CredentialVerificationService } from './credential-verification.service.js';

import { LoginService } from './login.service.js';

describe('LoginService', () => {
  const userId = randomUUID();

  const sessionId = randomUUID();

  const deviceId = randomUUID();

  const credentialId = randomUUID();

  const passwordChangedAt = new Date();

  const expiresAt = new Date(Date.now() + 60_000);

  const absoluteExpiresAt = new Date(Date.now() + 120_000);

  const input = {
    email: 'student@example.com',

    password: 'secure-password-example',

    clientId: randomUUID(),

    clientType: ClientType.WEB,

    deviceName: 'Chrome on macOS',
  };

  const verified = {
    authVersion: 0,

    userId,

    credentialId,

    passwordHash: 'test-password-hash',

    passwordChangedAt,
  };

  const user = {
    authVersion: 0,

    id: userId,

    email: input.email,

    displayName: 'Student',

    status: UserStatus.ACTIVE,

    emailVerifiedAt: new Date(),
  };

  const tx = {
    $queryRaw: vi.fn(),

    user: {
      findUnique: vi.fn(),
    },
  };

  const transaction = vi.fn();

  const credentials = {
    verify: vi.fn(),
  };

  const sessions = {
    createSession: vi.fn(),
  };

  const accessTokens = {
    issue: vi.fn(),
  };

  const refreshTokens = {
    issueInitialToken: vi.fn(),
  };

  let service: LoginService;

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.mockImplementation(
      async (callback: (transactionClient: typeof tx) => Promise<unknown>) =>
        callback(tx),
    );

    credentials.verify.mockResolvedValue(verified);

    tx.$queryRaw.mockResolvedValueOnce([{ id: userId }]).mockResolvedValueOnce([
      {
        id: credentialId,

        passwordHash: verified.passwordHash,

        passwordChangedAt,
      },
    ]);

    tx.user.findUnique.mockResolvedValue(user);

    sessions.createSession.mockResolvedValue({
      session: {
        id: sessionId,

        deviceId,

        expiresAt,

        absoluteExpiresAt,
      },
    });

    accessTokens.issue.mockResolvedValue({
      accessToken: 'test-access-token',

      tokenType: 'Bearer',

      expiresIn: 300,
    });

    refreshTokens.issueInitialToken.mockResolvedValue({
      refreshToken: 'test-refresh-token',

      expiresAt,
    });

    service = new LoginService(
      {
        $transaction: transaction,
      } as unknown as PrismaService,

      credentials as unknown as CredentialVerificationService,

      sessions as unknown as SessionService,

      accessTokens as unknown as AccessTokenService,

      refreshTokens as unknown as RefreshTokenIssuanceService,
    );
  });

  it('returns a complete login result', async () => {
    const result = await service.login(input);

    expect(result).toEqual({
      user: {
        id: userId,

        email: input.email,

        displayName: 'Student',
      },

      session: {
        id: sessionId,

        deviceId,

        expiresAt: expiresAt.toISOString(),

        absoluteExpiresAt: absoluteExpiresAt.toISOString(),
      },

      accessToken: 'test-access-token',

      tokenType: 'Bearer',

      expiresIn: 300,

      refreshToken: 'test-refresh-token',

      refreshTokenExpiresAt: expiresAt.toISOString(),
    });
  });

  it('verifies credentials before opening a transaction', async () => {
    credentials.verify.mockRejectedValue(
      new UnauthorizedException('Invalid email or password'),
    );

    await expect(service.login(input)).rejects.toThrow(UnauthorizedException);

    expect(transaction).not.toHaveBeenCalled();
  });

  it('creates the session inside the transaction', async () => {
    await service.login(input);

    expect(sessions.createSession).toHaveBeenCalledWith(
      {
        userId,

        clientId: input.clientId,

        clientType: input.clientType,

        displayName: input.deviceName,
      },

      tx,
    );
  });

  it('issues the refresh token inside the same transaction', async () => {
    await service.login(input);

    expect(refreshTokens.issueInitialToken).toHaveBeenCalledWith(
      {
        userId,

        sessionId,
      },

      tx,
    );
  });

  it('issues an access token for the new session', async () => {
    await service.login(input);

    expect(accessTokens.issue).toHaveBeenCalledWith({
      userId,

      sessionId,
    });
  });

  it('rejects a user deleted during verification', async () => {
    tx.user.findUnique.mockResolvedValue(null);

    await expect(service.login(input)).rejects.toThrow(UnauthorizedException);

    expect(sessions.createSession).not.toHaveBeenCalled();
  });

  it('rejects a user suspended during verification', async () => {
    tx.user.findUnique.mockResolvedValue({
      ...user,

      status: UserStatus.SUSPENDED,
    });

    await expect(service.login(input)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects credentials verified before account suspension and reactivation', async () => {
    tx.user.findUnique.mockResolvedValue({
      ...user,
      status: UserStatus.ACTIVE,
      authVersion: verified.authVersion + 2,
    });

    await expect(service.login(input)).rejects.toThrow(UnauthorizedException);

    expect(sessions.createSession).not.toHaveBeenCalled();
    expect(refreshTokens.issueInitialToken).not.toHaveBeenCalled();
    expect(accessTokens.issue).not.toHaveBeenCalled();
  });

  it('accepts fresh credentials after account reactivation', async () => {
    credentials.verify.mockResolvedValue({
      ...verified,
      authVersion: 2,
    });

    tx.user.findUnique.mockResolvedValue({
      ...user,
      authVersion: 2,
    });

    await expect(service.login(input)).resolves.toMatchObject({
      accessToken: 'test-access-token',
      refreshToken: 'test-refresh-token',
    });

    expect(sessions.createSession).toHaveBeenCalledTimes(1);
  });

  it('rejects any mismatched authentication revision', async () => {
    credentials.verify.mockResolvedValue({
      ...verified,
      authVersion: 5,
    });

    tx.user.findUnique.mockResolvedValue({
      ...user,
      authVersion: 4,
    });

    await expect(service.login(input)).rejects.toThrow(UnauthorizedException);

    expect(sessions.createSession).not.toHaveBeenCalled();
    expect(refreshTokens.issueInitialToken).not.toHaveBeenCalled();
    expect(accessTokens.issue).not.toHaveBeenCalled();
  });

  it('rejects a password changed during verification', async () => {
    tx.$queryRaw
      .mockReset()
      .mockResolvedValueOnce([{ id: userId }])
      .mockResolvedValueOnce([
        {
          id: credentialId,

          passwordHash: 'changed-password-hash',

          passwordChangedAt,
        },
      ]);

    await expect(service.login(input)).rejects.toThrow(UnauthorizedException);

    expect(sessions.createSession).not.toHaveBeenCalled();
  });

  it('does not issue tokens when session creation fails', async () => {
    sessions.createSession.mockRejectedValue(
      new Error('Session creation failed'),
    );

    await expect(service.login(input)).rejects.toThrow(
      'Session creation failed',
    );

    expect(accessTokens.issue).not.toHaveBeenCalled();

    expect(refreshTokens.issueInitialToken).not.toHaveBeenCalled();
  });

  it('propagates refresh token issuance failure', async () => {
    refreshTokens.issueInitialToken.mockRejectedValue(
      new Error('Refresh issuance failed'),
    );

    await expect(service.login(input)).rejects.toThrow(
      'Refresh issuance failed',
    );

    expect(accessTokens.issue).not.toHaveBeenCalled();
  });

  it('propagates access token issuance failure', async () => {
    accessTokens.issue.mockRejectedValue(new Error('Signing unavailable'));

    await expect(service.login(input)).rejects.toThrow('Signing unavailable');
  });

  it('does not expose credential information', async () => {
    const result = await service.login(input);

    const serialized = JSON.stringify(result);

    expect(serialized).not.toContain(verified.passwordHash);

    expect(serialized).not.toContain(input.password);

    expect(serialized).not.toContain(credentialId);
  });
});
