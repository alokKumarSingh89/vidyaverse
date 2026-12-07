import { randomUUID } from 'node:crypto';

import type { INestApplicationContext } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { Test } from '@nestjs/testing';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { UserStatus } from '../src/generated/prisma/enums.js';

import { DatabaseModule } from '../src/modules/database/database.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { PasswordResetTokenService } from '../src/modules/password-management/services/password-reset-token.service.js';

describe('Password reset token database schema', () => {
  let app: INestApplicationContext;

  let prisma: PrismaService;

  const tokens = new PasswordResetTokenService();

  const createdUserIds: string[] = [];

  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');

    if (
      process.env.NODE_ENV !== 'test' ||
      !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
      databaseUrl.pathname !== '/identity_test_db' ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error(
        'Password reset integration tests require an isolated test database',
      );
    }

    app = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,

          ignoreEnvFile: true,
        }),

        DatabaseModule,
      ],
    }).compile();

    await app.init();

    prisma = app.get(PrismaService);
  });

  afterEach(async () => {
    if (prisma && createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: {
          id: {
            in: createdUserIds,
          },
        },
      });

      createdUserIds.length = 0;
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  async function createUser() {
    const user = await prisma.user.create({
      data: {
        email: `reset-${randomUUID()}@example.test`,

        displayName: 'Password Reset Test User',

        status: UserStatus.ACTIVE,

        emailVerifiedAt: new Date(),

        credential: {
          create: {
            passwordHash: 'schema-test-only',
          },
        },
      },

      include: {
        credential: true,
      },
    });

    createdUserIds.push(user.id);

    return user;
  }

  async function createTokenData() {
    const user = await createUser();

    const generated = tokens.generate();

    const now = new Date();

    return {
      user,

      generated,

      data: {
        userId: user.id,

        tokenHash: generated.tokenHash,

        passwordChangedAt: user.credential!.passwordChangedAt,

        createdAt: now,

        expiresAt: tokens.calculateExpiration({
          now,
        }),
      },
    };
  }

  it('creates a password reset token', async () => {
    const { data } = await createTokenData();

    const record = await prisma.passwordResetToken.create({
      data,
    });

    expect(record.id).toBeDefined();

    expect(record.userId).toBe(data.userId);

    expect(record.tokenHash).toBe(data.tokenHash);

    expect(record.consumedAt).toBeNull();

    expect(record.revokedAt).toBeNull();
  });

  it('stores only the token hash', async () => {
    const { data, generated } = await createTokenData();

    const record = await prisma.passwordResetToken.create({
      data,
    });

    expect(record.tokenHash).not.toBe(generated.token);

    expect(JSON.stringify(record)).not.toContain(generated.token);
  });

  it('preserves the credential version timestamp', async () => {
    const { data } = await createTokenData();

    const record = await prisma.passwordResetToken.create({
      data,
    });

    expect(record.passwordChangedAt.getTime()).toBe(
      data.passwordChangedAt.getTime(),
    );
  });

  it('enforces unique token hashes across users', async () => {
    const first = await createTokenData();

    const second = await createTokenData();

    await prisma.passwordResetToken.create({
      data: first.data,
    });

    await expect(
      prisma.passwordResetToken.create({
        data: {
          ...second.data,

          tokenHash: first.data.tokenHash,
        },
      }),
    ).rejects.toThrow();
  });

  it('allows only one current token per user', async () => {
    const { data } = await createTokenData();

    await prisma.passwordResetToken.create({
      data,
    });

    await expect(
      prisma.passwordResetToken.create({
        data: {
          ...data,

          tokenHash: tokens.generate().tokenHash,
        },
      }),
    ).rejects.toThrow();
  });

  it('allows another token after revocation', async () => {
    const { data } = await createTokenData();

    const first = await prisma.passwordResetToken.create({
      data,
    });

    await prisma.passwordResetToken.update({
      where: {
        id: first.id,
      },

      data: {
        revokedAt: new Date(data.createdAt.getTime() + 1),
      },
    });

    const second = await prisma.passwordResetToken.create({
      data: {
        ...data,

        tokenHash: tokens.generate().tokenHash,
      },
    });

    expect(second.id).not.toBe(first.id);
  });

  it('allows another token after consumption', async () => {
    const { data } = await createTokenData();

    const first = await prisma.passwordResetToken.create({
      data,
    });

    await prisma.passwordResetToken.update({
      where: {
        id: first.id,
      },

      data: {
        consumedAt: new Date(data.createdAt.getTime() + 1),
      },
    });

    await expect(
      prisma.passwordResetToken.create({
        data: {
          ...data,

          tokenHash: tokens.generate().tokenHash,
        },
      }),
    ).resolves.toBeDefined();
  });

  it('requires expired current tokens to be revoked before replacement', async () => {
    const { data } = await createTokenData();

    const createdAt = new Date(Date.now() - 1_200_000);

    await prisma.passwordResetToken.create({
      data: {
        ...data,

        createdAt,

        expiresAt: new Date(createdAt.getTime() + 900_000),
      },
    });

    await expect(
      prisma.passwordResetToken.create({
        data: {
          ...data,

          tokenHash: tokens.generate().tokenHash,
        },
      }),
    ).rejects.toThrow();
  });

  it.each(['invalid', 'a'.repeat(63), 'A'.repeat(64), 'g'.repeat(64)])(
    'rejects invalid token hash %s',
    async (tokenHash) => {
      const { data } = await createTokenData();

      await expect(
        prisma.passwordResetToken.create({
          data: {
            ...data,

            tokenHash,
          },
        }),
      ).rejects.toThrow();
    },
  );

  it('rejects expiration equal to creation time', async () => {
    const { data } = await createTokenData();

    await expect(
      prisma.passwordResetToken.create({
        data: {
          ...data,

          expiresAt: data.createdAt,
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects expiration before creation time', async () => {
    const { data } = await createTokenData();

    await expect(
      prisma.passwordResetToken.create({
        data: {
          ...data,

          expiresAt: new Date(data.createdAt.getTime() - 1),
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects consumption before creation time', async () => {
    const { data } = await createTokenData();

    await expect(
      prisma.passwordResetToken.create({
        data: {
          ...data,

          consumedAt: new Date(data.createdAt.getTime() - 1),
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects revocation before creation time', async () => {
    const { data } = await createTokenData();

    await expect(
      prisma.passwordResetToken.create({
        data: {
          ...data,

          revokedAt: new Date(data.createdAt.getTime() - 1),
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects simultaneously consumed and revoked tokens', async () => {
    const { data } = await createTokenData();

    const terminalTime = new Date(data.createdAt.getTime() + 1);

    await expect(
      prisma.passwordResetToken.create({
        data: {
          ...data,

          consumedAt: terminalTime,

          revokedAt: terminalTime,
        },
      }),
    ).rejects.toThrow();
  });

  it('prevents concurrent creation of multiple current tokens', async () => {
    const { data } = await createTokenData();

    const results = await Promise.allSettled([
      prisma.passwordResetToken.create({
        data,
      }),

      prisma.passwordResetToken.create({
        data: {
          ...data,

          tokenHash: tokens.generate().tokenHash,
        },
      }),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);

    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);

    expect(
      await prisma.passwordResetToken.count({
        where: {
          userId: data.userId,

          consumedAt: null,

          revokedAt: null,
        },
      }),
    ).toBe(1);
  });

  it('deletes reset tokens when their user is deleted', async () => {
    const { user, data } = await createTokenData();

    const token = await prisma.passwordResetToken.create({
      data,
    });

    await prisma.user.delete({
      where: {
        id: user.id,
      },
    });

    expect(
      await prisma.passwordResetToken.findUnique({
        where: {
          id: token.id,
        },
      }),
    ).toBeNull();
  });
});
