import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import { Test } from '@nestjs/testing';

import type { TestingModule } from '@nestjs/testing';

import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { AppModule } from '../src/app.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { RateLimitService } from '../src/modules/rate-limit/services/rate-limit.service.js';

import { ResendVerificationService } from '../src/modules/auth/services/resend-verification.service.js';

import { OutboxService } from '../src/modules/outbox/services/outbox.service.js';

import { VerificationTokenService } from '../src/modules/auth/services/verification-token.service.js';

describe('Resend verification integration', () => {
  let module: TestingModule;

  let prisma: PrismaService;

  let service: ResendVerificationService;

  let outbox: OutboxService;

  let tokens: VerificationTokenService;

  const createdUserIds: string[] = [];

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? '');

    if (
      url.pathname !== '/identity_test_db' ||
      !['localhost', '127.0.0.1'].includes(url.hostname)
    ) {
      throw new Error('Tests require the local identity_test_db database');
    }

    if (process.env.OUTBOX_WORKER_ENABLED !== 'false') {
      throw new Error('Outbox worker must be disabled for integration tests');
    }

    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(RateLimitService)
      .useValue({
        consume: async () => ({
          allowed: true,

          limit: 100,

          remaining: 99,

          retryAfterSeconds: 0,

          resetAfterSeconds: 60,
        }),
      })
      .compile();

    await module.init();

    prisma = module.get(PrismaService);

    service = module.get(ResendVerificationService);

    outbox = module.get(OutboxService);

    tokens = module.get(VerificationTokenService);
  });

  afterEach(async () => {
    vi.restoreAllMocks();

    if (!prisma || createdUserIds.length === 0) {
      return;
    }

    const ids = [...createdUserIds];

    await prisma.outboxEvent.deleteMany({
      where: {
        aggregateId: {
          in: ids,
        },
      },
    });

    await prisma.user.deleteMany({
      where: {
        id: {
          in: ids,
        },
      },
    });

    createdUserIds.length = 0;
  });

  afterAll(async () => {
    await module?.close();
  });

  async function createPendingUser() {
    const email = `resend-${randomUUID()}@example.com`;

    const user = await prisma.user.create({
      data: {
        email,

        displayName: 'Integration Learner',

        status: 'PENDING_VERIFICATION',
      },
    });

    createdUserIds.push(user.id);

    const generated = tokens.generate();

    const token = await prisma.verificationToken.create({
      data: {
        userId: user.id,

        tokenHash: generated.tokenHash,

        expiresAt: generated.expiresAt,

        createdAt: new Date(Date.now() - 120_000),
      },
    });

    return {
      user,

      token,

      email,
    };
  }

  it('revokes the old token and creates a new token and outbox event', async () => {
    const { user, token, email } = await createPendingUser();

    await service.resend({ email });

    const previous = await prisma.verificationToken.findUniqueOrThrow({
      where: {
        id: token.id,
      },
    });

    expect(previous.revokedAt).not.toBeNull();

    const activeTokens = await prisma.verificationToken.findMany({
      where: {
        userId: user.id,

        revokedAt: null,

        consumedAt: null,
      },
    });

    expect(activeTokens).toHaveLength(1);

    expect(activeTokens[0].id).not.toBe(token.id);

    const events = await prisma.outboxEvent.findMany({
      where: {
        aggregateId: user.id,
      },
    });

    expect(events).toHaveLength(1);

    expect(events[0].status).toBe('PENDING');
  });

  it('creates only one new token during concurrent resend requests', async () => {
    const { user, email } = await createPendingUser();

    await Promise.all(
      Array.from(
        { length: 5 },

        () => service.resend({ email }),
      ),
    );

    const activeTokens = await prisma.verificationToken.count({
      where: {
        userId: user.id,

        revokedAt: null,

        consumedAt: null,
      },
    });

    const totalTokens = await prisma.verificationToken.count({
      where: {
        userId: user.id,
      },
    });

    const events = await prisma.outboxEvent.count({
      where: {
        aggregateId: user.id,
      },
    });

    expect(activeTokens).toBe(1);

    expect(totalTokens).toBe(2);

    expect(events).toBe(1);
  });

  it('rolls back token changes when outbox insertion fails', async () => {
    const { user, token, email } = await createPendingUser();

    vi.spyOn(
      outbox,

      'enqueueEmailVerification',
    ).mockRejectedValueOnce(new Error('Simulated outbox failure'));

    await expect(service.resend({ email })).rejects.toThrow(
      'Simulated outbox failure',
    );

    const previous = await prisma.verificationToken.findUniqueOrThrow({
      where: {
        id: token.id,
      },
    });

    expect(previous.revokedAt).toBeNull();

    expect(
      await prisma.verificationToken.count({
        where: {
          userId: user.id,
        },
      }),
    ).toBe(1);

    expect(
      await prisma.outboxEvent.count({
        where: {
          aggregateId: user.id,
        },
      }),
    ).toBe(0);
  });

  it('does not issue a token for an active account', async () => {
    const { user, email } = await createPendingUser();

    await prisma.user.update({
      where: {
        id: user.id,
      },

      data: {
        status: 'ACTIVE',

        emailVerifiedAt: new Date(),
      },
    });

    const response = await service.resend({ email });

    expect(response.status).toBe('ACCEPTED');

    expect(
      await prisma.outboxEvent.count({
        where: {
          aggregateId: user.id,
        },
      }),
    ).toBe(0);
  });
});
