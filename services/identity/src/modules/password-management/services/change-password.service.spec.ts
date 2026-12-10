import { randomUUID } from 'node:crypto';

import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  SessionStatus,
  SessionRevocationReason,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { PasswordService } from '../../auth/services/password.service.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { ChangePasswordService } from './change-password.service.js';

describe('ChangePasswordService', () => {
  const userId = randomUUID();

  const sessionId = randomUUID();

  const deviceId = randomUUID();

  const credentialId = randomUUID();

  const now = new Date();

  const credential = {
    id: credentialId,

    passwordHash: 'old-password-hash',

    passwordChangedAt: new Date(now.getTime() - 60_000),
  };

  const principal: AuthenticatedPrincipal = {
    userId,

    sessionId,

    tokenId: randomUUID(),

    issuedAt: Math.floor(Date.now() / 1000),

    expiresAt: Math.floor(Date.now() / 1000) + 300,
  };

  const input = {
    currentPassword: 'Current-password-2026',

    newPassword: 'New-secure-password-2026',
  };

  const findUnique = vi.fn();

  const verify = vi.fn();

  const hash = vi.fn();

  const queryRaw = vi.fn();

  const updateCredential = vi.fn();

  const updateSessions = vi.fn();

  const updatePasswordResetTokens = vi.fn();

  const findSession = vi.fn();

  const transaction = vi.fn();

  const tx = {
    $queryRaw: queryRaw,

    credential: {
      update: updateCredential,
    },

    passwordResetToken: {
      updateMany: updatePasswordResetTokens,
    },

    session: {
      findFirst: findSession,

      updateMany: updateSessions,
    },
  };

  let service: ChangePasswordService;

  function eligibleUser() {
    return {
      id: userId,

      status: UserStatus.ACTIVE,

      emailVerifiedAt: now,
    };
  }

  function activeSession() {
    return {
      id: sessionId,

      status: SessionStatus.ACTIVE,

      revokedAt: null,

      expiresAt: new Date(now.getTime() + 60_000),

      absoluteExpiresAt: new Date(now.getTime() + 120_000),
    };
  }

  function configureLocks(lockedCredential = credential) {
    queryRaw
      .mockResolvedValueOnce([eligibleUser()])
      .mockResolvedValueOnce([lockedCredential])
      .mockResolvedValueOnce([
        {
          id: deviceId,

          revokedAt: null,
        },
      ])
      .mockResolvedValueOnce([activeSession()])
      .mockResolvedValueOnce([
        {
          now,
        },
      ]);
  }

  beforeEach(() => {
    vi.resetAllMocks();

    findUnique.mockResolvedValue({
      ...eligibleUser(),

      childProfile: null,

      credential,
    });

    // Simulate actual password verification.
    // Only the current password matches
    // the existing stored password hash.
    verify.mockImplementation(
      async (
        password: string,

        passwordHash: string,
      ): Promise<boolean> =>
        password === input.currentPassword &&
        passwordHash === credential.passwordHash,
    );

    hash.mockResolvedValue('new-password-hash');

    findSession.mockResolvedValue({
      deviceId,
    });

    updateCredential.mockResolvedValue({});

    updatePasswordResetTokens.mockResolvedValue({
      count: 1,
    });

    updateSessions.mockResolvedValue({
      count: 3,
    });

    transaction.mockImplementation(
      async (operation: (transactionClient: typeof tx) => Promise<unknown>) =>
        operation(tx),
    );

    service = new ChangePasswordService(
      {
        user: {
          findUnique,
        },

        $transaction: transaction,
      } as unknown as PrismaService,

      {
        verify,

        hash,
      } as unknown as PasswordService,
    );
  });

  it('changes the password successfully', async () => {
    configureLocks();

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).resolves.toEqual({
      success: true,

      revokedSessions: 3,

      requiresReauthentication: true,
    });
  });

  it('verifies the current password', async () => {
    configureLocks();

    await service.changePassword(
      principal,

      input,
    );

    expect(verify).toHaveBeenNthCalledWith(
      1,

      input.currentPassword,

      credential.passwordHash,
    );
  });

  it('verifies that the new password does not match the existing hash', async () => {
    configureLocks();

    await service.changePassword(
      principal,

      input,
    );

    expect(verify).toHaveBeenNthCalledWith(
      2,

      input.newPassword,

      credential.passwordHash,
    );

    expect(verify).toHaveBeenCalledTimes(2);
  });

  it('hashes the new password', async () => {
    configureLocks();

    await service.changePassword(
      principal,

      input,
    );

    expect(hash).toHaveBeenCalledWith(input.newPassword);

    expect(hash).toHaveBeenCalledTimes(1);
  });

  it('persists only the new password hash', async () => {
    configureLocks();

    await service.changePassword(
      principal,

      input,
    );

    expect(updateCredential).toHaveBeenCalledWith({
      where: {
        id: credentialId,
      },

      data: {
        passwordHash: 'new-password-hash',

        passwordChangedAt: now,
      },
    });
  });

  it('revokes all outstanding password reset tokens', async () => {
    configureLocks();

    await service.changePassword(
      principal,

      input,
    );

    expect(updatePasswordResetTokens).toHaveBeenCalledWith({
      where: {
        userId,

        consumedAt: null,

        revokedAt: null,
      },

      data: {
        revokedAt: now,
      },
    });

    expect(updatePasswordResetTokens).toHaveBeenCalledTimes(1);
  });

  it('revokes all active sessions for the user', async () => {
    configureLocks();

    await service.changePassword(
      principal,

      input,
    );

    expect(updateSessions).toHaveBeenCalledWith({
      where: {
        userId,

        status: SessionStatus.ACTIVE,
      },

      data: {
        status: SessionStatus.REVOKED,

        revokedAt: now,

        revocationReason: SessionRevocationReason.PASSWORD_CHANGED,
      },
    });
  });

  it('hashes before opening the database transaction', async () => {
    configureLocks();

    await service.changePassword(
      principal,

      input,
    );

    expect(hash.mock.invocationCallOrder[0]!).toBeLessThan(
      transaction.mock.invocationCallOrder[0]!,
    );
  });

  it('rejects an incorrect current password', async () => {
    verify.mockResolvedValue(false);

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow(UnauthorizedException);

    expect(verify).toHaveBeenCalledTimes(1);

    expect(hash).not.toHaveBeenCalled();

    expect(transaction).not.toHaveBeenCalled();
  });

  it('rejects reuse of the current password', async () => {
    await expect(
      service.changePassword(
        principal,

        {
          currentPassword: input.currentPassword,

          newPassword: input.currentPassword,
        },
      ),
    ).rejects.toThrow(BadRequestException);

    expect(hash).not.toHaveBeenCalled();

    expect(transaction).not.toHaveBeenCalled();
  });

  it('rejects a different password input that matches the existing hash', async () => {
    verify.mockResolvedValue(true);

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow('New password must be different from current password');

    expect(verify).toHaveBeenCalledTimes(2);

    expect(hash).not.toHaveBeenCalled();

    expect(transaction).not.toHaveBeenCalled();
  });

  it('rejects missing users', async () => {
    findUnique.mockResolvedValue(null);

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow(UnauthorizedException);

    expect(verify).not.toHaveBeenCalled();
  });

  it('rejects suspended users', async () => {
    findUnique.mockResolvedValue({
      ...eligibleUser(),

      status: UserStatus.SUSPENDED,

      credential,
    });

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects users without credentials', async () => {
    findUnique.mockResolvedValue({
      ...eligibleUser(),

      credential: null,
    });

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects concurrent credential changes', async () => {
    configureLocks({
      ...credential,

      passwordHash: 'concurrently-updated-password-hash',
    });

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow(ConflictException);

    expect(updateCredential).not.toHaveBeenCalled();

    expect(updatePasswordResetTokens).not.toHaveBeenCalled();

    expect(updateSessions).not.toHaveBeenCalled();
  });

  it('rejects a missing session inside the transaction', async () => {
    configureLocks();

    findSession.mockResolvedValue(null);

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow(UnauthorizedException);

    expect(updateCredential).not.toHaveBeenCalled();

    expect(updatePasswordResetTokens).not.toHaveBeenCalled();
  });

  it('rejects a revoked device inside the transaction', async () => {
    queryRaw
      .mockResolvedValueOnce([eligibleUser()])
      .mockResolvedValueOnce([credential])
      .mockResolvedValueOnce([
        {
          id: deviceId,

          revokedAt: now,
        },
      ]);

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow(UnauthorizedException);

    expect(updateCredential).not.toHaveBeenCalled();
  });

  it('rejects an expired session inside the transaction', async () => {
    queryRaw
      .mockResolvedValueOnce([eligibleUser()])
      .mockResolvedValueOnce([credential])
      .mockResolvedValueOnce([
        {
          id: deviceId,

          revokedAt: null,
        },
      ])
      .mockResolvedValueOnce([
        {
          ...activeSession(),

          expiresAt: now,
        },
      ])
      .mockResolvedValueOnce([
        {
          now,
        },
      ]);

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow(UnauthorizedException);

    expect(updateCredential).not.toHaveBeenCalled();
  });

  it('rejects invalid password length', async () => {
    await expect(
      service.changePassword(
        principal,

        {
          ...input,

          newPassword: 'short',
        },
      ),
    ).rejects.toThrow(BadRequestException);

    expect(findUnique).not.toHaveBeenCalled();
  });

  it('rejects malformed Unicode passwords', async () => {
    await expect(
      service.changePassword(
        principal,

        {
          ...input,

          newPassword: 'New-secure-password-2026\uD800',
        },
      ),
    ).rejects.toThrow(BadRequestException);

    expect(findUnique).not.toHaveBeenCalled();

    expect(hash).not.toHaveBeenCalled();
  });

  it('propagates hashing capacity errors', async () => {
    verify.mockRejectedValue(new ServiceUnavailableException());

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow(ServiceUnavailableException);

    expect(transaction).not.toHaveBeenCalled();
  });

  it('propagates password reuse verification capacity errors', async () => {
    verify
      .mockResolvedValueOnce(true)
      .mockRejectedValueOnce(new ServiceUnavailableException());

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow(ServiceUnavailableException);

    expect(hash).not.toHaveBeenCalled();

    expect(transaction).not.toHaveBeenCalled();
  });

  it('propagates password hashing failures', async () => {
    hash.mockRejectedValue(new Error('Hashing failed'));

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow('Hashing failed');

    expect(transaction).not.toHaveBeenCalled();
  });

  it('propagates credential update failures', async () => {
    configureLocks();

    updateCredential.mockRejectedValue(new Error('Credential update failed'));

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow('Credential update failed');

    expect(updatePasswordResetTokens).not.toHaveBeenCalled();

    expect(updateSessions).not.toHaveBeenCalled();
  });

  it('propagates password reset token revocation failures', async () => {
    configureLocks();

    updatePasswordResetTokens.mockRejectedValue(
      new Error('Password reset token revocation failed'),
    );

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow('Password reset token revocation failed');

    expect(updateSessions).not.toHaveBeenCalled();
  });

  it('propagates session revocation failures', async () => {
    configureLocks();

    updateSessions.mockRejectedValue(new Error('Revocation failed'));

    await expect(
      service.changePassword(
        principal,

        input,
      ),
    ).rejects.toThrow('Revocation failed');
  });

  it('uses bounded transaction settings', async () => {
    configureLocks();

    await service.changePassword(
      principal,

      input,
    );

    expect(transaction).toHaveBeenCalledWith(
      expect.any(Function),

      {
        maxWait: 5_000,

        timeout: 10_000,
      },
    );
  });
});
