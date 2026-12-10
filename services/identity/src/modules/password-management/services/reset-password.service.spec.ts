import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../database/prisma.service.js';

import type { PasswordService } from '../../auth/services/password.service.js';

import { PasswordResetTokenService } from './password-reset-token.service.js';

import { ResetPasswordService } from './reset-password.service.js';

describe('ResetPasswordService', () => {
  const userId = 'c0a80101-0000-4000-8000-000000000001';

  const credentialId = 'c0a80101-0000-4000-8000-000000000002';

  const tokenId = 'c0a80101-0000-4000-8000-000000000003';

  const tokens = new PasswordResetTokenService();

  const generated = tokens.generate();

  const input = {
    token: generated.token,

    newPassword: 'NewSecurePassword123!',
  };

  const now = new Date();

  const passwordChangedAt = new Date(now.getTime() - 86_400_000);

  const credential = {
    id: credentialId,

    passwordHash: 'old-password-hash',

    passwordChangedAt,
  };

  const user = {
    id: userId,

    status: 'ACTIVE',

    emailVerifiedAt: passwordChangedAt,
  };

  const tokenRecord = {
    id: tokenId,

    userId,

    tokenHash: generated.tokenHash,

    passwordChangedAt,

    createdAt: new Date(now.getTime() - 60_000),

    expiresAt: new Date(now.getTime() + 840_000),

    consumedAt: null,

    revokedAt: null,
  };

  const tx = {
    $queryRaw: vi.fn(),

    credential: {
      update: vi.fn(),
    },

    passwordResetToken: {
      updateMany: vi.fn(),
    },

    session: {
      updateMany: vi.fn(),
    },
  };

  const prisma = {
    passwordResetToken: {
      findUnique: vi.fn(),
    },

    $transaction: vi.fn(),
  };

  const passwords = {
    verify: vi.fn(),

    hash: vi.fn(),
  };

  let service: ResetPasswordService;

  function createCandidate() {
    return {
      ...tokenRecord,

      user: {
        ...user,

        childProfile: null,

        credential: {
          ...credential,
        },
      },
    };
  }

  function mockLockedRecords(
    overrides: {
      user?: unknown[];

      credential?: unknown[];

      token?: unknown[];

      time?: unknown[];
    } = {},
  ): void {
    tx.$queryRaw.mockReset();

    tx.$queryRaw
      .mockResolvedValueOnce(overrides.user ?? [user])
      .mockResolvedValueOnce(overrides.credential ?? [credential])
      .mockResolvedValueOnce(overrides.token ?? [tokenRecord])
      .mockResolvedValueOnce(overrides.time ?? [{ now }]);
  }

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.passwordResetToken.findUnique.mockResolvedValue(createCandidate());

    passwords.verify.mockResolvedValue(false);

    passwords.hash.mockResolvedValue('new-password-hash');

    mockLockedRecords();

    tx.passwordResetToken.updateMany.mockResolvedValue({
      count: 1,
    });

    tx.credential.update.mockResolvedValue({});

    tx.session.updateMany.mockResolvedValue({
      count: 3,
    });

    prisma.$transaction.mockImplementation(
      async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
    );

    service = new ResetPasswordService(
      prisma as unknown as PrismaService,

      passwords as unknown as PasswordService,

      tokens,
    );
  });

  it('resets the password successfully', async () => {
    await expect(service.resetPassword(input)).resolves.toEqual({
      success: true,

      requiresReauthentication: true,
    });
  });

  it('rejects malformed tokens before querying the database', async () => {
    await expect(
      service.resetPassword({
        ...input,

        token: 'invalid-token',
      }),
    ).rejects.toThrow('Invalid or expired password reset token');

    expect(prisma.passwordResetToken.findUnique).not.toHaveBeenCalled();
  });

  it('rejects short passwords', async () => {
    await expect(
      service.resetPassword({
        ...input,

        newPassword: 'short',
      }),
    ).rejects.toThrow('Invalid password length');
  });

  it('rejects malformed Unicode passwords', async () => {
    await expect(
      service.resetPassword({
        ...input,

        newPassword: 'SecurePassword123\uD800',
      }),
    ).rejects.toThrow('Invalid password input');
  });

  it('rejects unknown tokens', async () => {
    prisma.passwordResetToken.findUnique.mockResolvedValueOnce(null);

    await expect(service.resetPassword(input)).rejects.toThrow(
      'Invalid or expired password reset token',
    );

    expect(passwords.hash).not.toHaveBeenCalled();
  });

  it('rejects consumed tokens', async () => {
    prisma.passwordResetToken.findUnique.mockResolvedValueOnce({
      ...createCandidate(),

      consumedAt: now,
    });

    await expect(service.resetPassword(input)).rejects.toThrow(
      'Invalid or expired password reset token',
    );
  });

  it('rejects revoked tokens', async () => {
    prisma.passwordResetToken.findUnique.mockResolvedValueOnce({
      ...createCandidate(),

      revokedAt: now,
    });

    await expect(service.resetPassword(input)).rejects.toThrow(
      'Invalid or expired password reset token',
    );
  });

  it('rejects expired tokens', async () => {
    prisma.passwordResetToken.findUnique.mockResolvedValueOnce({
      ...createCandidate(),

      expiresAt: new Date(now.getTime() - 1),
    });

    await expect(service.resetPassword(input)).rejects.toThrow(
      'Invalid or expired password reset token',
    );
  });

  it('rejects suspended accounts', async () => {
    prisma.passwordResetToken.findUnique.mockResolvedValueOnce({
      ...createCandidate(),

      user: {
        ...createCandidate().user,

        status: 'SUSPENDED',
      },
    });

    await expect(service.resetPassword(input)).rejects.toThrow(
      'Invalid or expired password reset token',
    );
  });

  it('rejects unverified accounts', async () => {
    prisma.passwordResetToken.findUnique.mockResolvedValueOnce({
      ...createCandidate(),

      user: {
        ...createCandidate().user,

        emailVerifiedAt: null,
      },
    });

    await expect(service.resetPassword(input)).rejects.toThrow(
      'Invalid or expired password reset token',
    );
  });

  it('rejects password reuse', async () => {
    passwords.verify.mockResolvedValueOnce(true);

    await expect(service.resetPassword(input)).rejects.toThrow(
      'New password must be different from current password',
    );

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects credentials changed during password hashing', async () => {
    mockLockedRecords({
      credential: [
        {
          ...credential,

          passwordHash: 'different-hash',
        },
      ],
    });

    await expect(service.resetPassword(input)).rejects.toThrow(
      'Invalid or expired password reset token',
    );

    expect(tx.credential.update).not.toHaveBeenCalled();
  });

  it('rejects a token consumed by a concurrent request', async () => {
    mockLockedRecords({
      token: [
        {
          ...tokenRecord,

          consumedAt: now,
        },
      ],
    });

    await expect(service.resetPassword(input)).rejects.toThrow(
      'Invalid or expired password reset token',
    );

    expect(tx.credential.update).not.toHaveBeenCalled();
  });

  it('rejects tokens that expire before transactional consumption', async () => {
    mockLockedRecords({
      time: [
        {
          now: tokenRecord.expiresAt,
        },
      ],
    });

    await expect(service.resetPassword(input)).rejects.toThrow(
      'Invalid or expired password reset token',
    );
  });

  it('requires exactly one token to be consumed', async () => {
    tx.passwordResetToken.updateMany.mockResolvedValueOnce({
      count: 0,
    });

    await expect(service.resetPassword(input)).rejects.toThrow(
      'Invalid or expired password reset token',
    );

    expect(tx.credential.update).not.toHaveBeenCalled();
  });

  it('stores only the new password hash', async () => {
    await service.resetPassword(input);

    expect(tx.credential.update).toHaveBeenCalledWith({
      where: {
        id: credentialId,
      },

      data: {
        passwordHash: 'new-password-hash',

        passwordChangedAt: now,
      },
    });
  });

  it('revokes all remaining reset tokens', async () => {
    await service.resetPassword(input);

    expect(tx.passwordResetToken.updateMany).toHaveBeenNthCalledWith(
      2,

      {
        where: {
          userId,

          consumedAt: null,

          revokedAt: null,
        },

        data: {
          revokedAt: now,
        },
      },
    );
  });

  it('revokes all active sessions belonging to the user', async () => {
    await service.resetPassword(input);

    expect(tx.session.updateMany).toHaveBeenCalledWith({
      where: {
        userId,

        status: 'ACTIVE',
      },

      data: {
        status: 'REVOKED',

        revokedAt: now,

        revocationReason: 'PASSWORD_CHANGED',
      },
    });
  });

  it('propagates credential update failures', async () => {
    tx.credential.update.mockRejectedValueOnce(new Error('Database failure'));

    await expect(service.resetPassword(input)).rejects.toThrow(
      'Database failure',
    );

    expect(tx.session.updateMany).not.toHaveBeenCalled();
  });

  it('propagates session revocation failures', async () => {
    tx.session.updateMany.mockRejectedValueOnce(
      new Error('Session update failed'),
    );

    await expect(service.resetPassword(input)).rejects.toThrow(
      'Session update failed',
    );
  });

  it('uses bounded transaction timeouts', async () => {
    await service.resetPassword(input);

    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),

      {
        maxWait: 5_000,

        timeout: 10_000,
      },
    );
  });
});
