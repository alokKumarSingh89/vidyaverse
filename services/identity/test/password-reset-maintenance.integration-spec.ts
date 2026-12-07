import { randomUUID } from 'node:crypto';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { ConfigModule } from '@nestjs/config';

import { Test } from '@nestjs/testing';

import type { TestingModule } from '@nestjs/testing';

import { DatabaseModule } from '../src/modules/database/database.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { PasswordResetTokenService } from '../src/modules/password-management/services/password-reset-token.service.js';

import { PasswordResetMaintenanceService } from '../src/modules/password-management/services/password-reset-maintenance.service.js';

const DAY_MS = 86_400_000;

describe('Password reset maintenance integration', () => {
  let moduleRef: TestingModule;

  let prisma: PrismaService;

  let maintenance: PasswordResetMaintenanceService;

  const tokens = new PasswordResetTokenService();

  const userIds = new Set<string>();

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? '');

    if (
      process.env.NODE_ENV !== 'test' ||
      !['localhost', '127.0.0.1'].includes(url.hostname) ||
      url.pathname !== '/identity_test_db' ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error('Unsafe integration test database configuration');
    }

    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,

          ignoreEnvFile: true,
        }),

        DatabaseModule,
      ],

      providers: [PasswordResetMaintenanceService],
    }).compile();

    await moduleRef.init();

    prisma = moduleRef.get(PrismaService);

    maintenance = moduleRef.get(PasswordResetMaintenanceService);
  });

  afterEach(async () => {
    if (userIds.size > 0) {
      await prisma.user.deleteMany({
        where: {
          id: {
            in: Array.from(userIds),
          },
        },
      });

      userIds.clear();
    }
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  async function createToken(options: {
    ageDays: number;

    consumedAgeDays?: number;

    revokedAgeDays?: number;
  }) {
    const now = Date.now();

    const createdAt = new Date(now - options.ageDays * DAY_MS);

    const user = await prisma.user.create({
      data: {
        email: `maintenance-${randomUUID()}@example.test`,

        displayName: 'Maintenance Test',

        status: 'ACTIVE',

        emailVerifiedAt: createdAt,

        credential: {
          create: {
            passwordHash: 'integration-test-only',

            passwordChangedAt: createdAt,
          },
        },
      },
    });

    userIds.add(user.id);

    const generated = tokens.generate();

    return prisma.passwordResetToken.create({
      data: {
        userId: user.id,

        tokenHash: generated.tokenHash,

        passwordChangedAt: createdAt,

        createdAt,

        expiresAt: new Date(createdAt.getTime() + 900_000),

        consumedAt:
          options.consumedAgeDays === undefined
            ? null
            : new Date(now - options.consumedAgeDays * DAY_MS),

        revokedAt:
          options.revokedAgeDays === undefined
            ? null
            : new Date(now - options.revokedAgeDays * DAY_MS),
      },
    });
  }

  async function findToken(id: string) {
    return prisma.passwordResetToken.findUnique({
      where: {
        id,
      },
    });
  }

  it('deletes expired tokens older than retention', async () => {
    const token = await createToken({
      ageDays: 40,
    });

    await maintenance.run();

    expect(await findToken(token.id)).toBeNull();
  });

  it('deletes old consumed tokens', async () => {
    const token = await createToken({
      ageDays: 40,

      consumedAgeDays: 40,
    });

    await maintenance.run();

    expect(await findToken(token.id)).toBeNull();
  });

  it('deletes old revoked tokens', async () => {
    const token = await createToken({
      ageDays: 40,

      revokedAgeDays: 39,
    });

    await maintenance.run();

    expect(await findToken(token.id)).toBeNull();
  });

  it('preserves valid reset tokens', async () => {
    const token = await createToken({
      ageDays: 0,
    });

    await maintenance.run();

    expect(await findToken(token.id)).not.toBeNull();
  });

  it('preserves recently expired tokens', async () => {
    const token = await createToken({
      ageDays: 2,
    });

    await maintenance.run();

    expect(await findToken(token.id)).not.toBeNull();
  });

  it('preserves old tokens revoked recently', async () => {
    const token = await createToken({
      ageDays: 40,

      revokedAgeDays: 1,
    });

    await maintenance.run();

    expect(await findToken(token.id)).not.toBeNull();
  });

  it('preserves recently consumed tokens', async () => {
    const token = await createToken({
      ageDays: 1,

      consumedAgeDays: 1,
    });

    await maintenance.run();

    expect(await findToken(token.id)).not.toBeNull();
  });

  it('preserves users and credentials during cleanup', async () => {
    const token = await createToken({
      ageDays: 40,
    });

    await maintenance.run();

    const user = await prisma.user.findUnique({
      where: {
        id: token.userId,
      },

      include: {
        credential: true,
      },
    });

    expect(user).not.toBeNull();

    expect(user?.credential).not.toBeNull();
  });

  it('supports concurrent maintenance workers', async () => {
    const records = [];

    for (let index = 0; index < 6; index++) {
      records.push(
        await createToken({
          ageDays: 40,
        }),
      );
    }

    await Promise.all([
      maintenance.run({
        batchSize: 2,
      }),

      maintenance.run({
        batchSize: 2,
      }),
    ]);

    const remaining = await prisma.passwordResetToken.count({
      where: {
        id: {
          in: records.map((record) => record.id),
        },
      },
    });

    expect(remaining).toBe(0);
  });

  it('skips records locked by another transaction', async () => {
    const token = await createToken({
      ageDays: 40,
    });

    await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`
          SELECT id
          FROM password_reset_tokens
          WHERE id = ${token.id}::uuid
          FOR UPDATE
        `;

        await maintenance.run();

        const existing = await tx.passwordResetToken.findUnique({
          where: {
            id: token.id,
          },
        });

        expect(existing).not.toBeNull();
      },

      {
        timeout: 10_000,
      },
    );

    await maintenance.run();

    expect(await findToken(token.id)).toBeNull();
  });

  it('supports repeated cleanup safely', async () => {
    const token = await createToken({
      ageDays: 40,
    });

    await maintenance.run();

    await maintenance.run();

    expect(await findToken(token.id)).toBeNull();
  });
});
