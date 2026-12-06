import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import { Test } from '@nestjs/testing';

import type { TestingModule } from '@nestjs/testing';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { RegistrationService } from '../src/modules/auth/services/registration.service.js';

describe('Registration integration', () => {
  let module: TestingModule;

  let prisma: PrismaService;

  let registration: RegistrationService;

  const testEmails = new Set<string>();

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? '');

    if (
      url.pathname !== '/identity_test_db' ||
      !['localhost', '127.0.0.1'].includes(url.hostname)
    ) {
      throw new Error('Tests require local identity_test_db');
    }

    if (process.env.OUTBOX_WORKER_ENABLED !== 'false') {
      throw new Error('Outbox worker must be disabled');
    }

    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    await module.init();

    prisma = module.get(PrismaService);

    registration = module.get(RegistrationService);
  });

  afterEach(async () => {
    if (!prisma || testEmails.size === 0) {
      return;
    }

    const emails = [...testEmails];

    await prisma.$transaction(async (transaction) => {
      const users = await transaction.user.findMany({
        where: {
          email: {
            in: emails,
          },
        },

        select: {
          id: true,
        },
      });

      const userIds = users.map((user) => user.id);

      await transaction.outboxEvent.deleteMany({
        where: {
          aggregateId: {
            in: userIds,
          },
        },
      });

      await transaction.user.deleteMany({
        where: {
          id: {
            in: userIds,
          },
        },
      });
    });

    testEmails.clear();
  });

  afterAll(async () => {
    await module?.close();
  });

  function createTestEmail(): string {
    const email = `registration-${randomUUID()}@example.com`;

    testEmails.add(email);

    return email;
  }

  it('creates a pending account without credentials or roles', async () => {
    const email = createTestEmail();

    const response = await registration.register({
      email,
    });

    expect(response.status).toBe('ACCEPTED');

    const user = await prisma.user.findUniqueOrThrow({
      where: {
        email,
      },

      include: {
        credential: true,

        roles: {
          include: {
            role: true,
          },
        },
      },
    });

    expect(user.email).toBe(email);

    expect(user.displayName).toBe('Pending learner');

    expect(user.status).toBe('PENDING_VERIFICATION');

    expect(user.emailVerifiedAt).toBeNull();

    expect(user.credential).toBeNull();

    expect(user.roles).toHaveLength(0);
  });

  it('creates a verification token and encrypted outbox event', async () => {
    const email = createTestEmail();

    await registration.register({
      email,
    });

    const user = await prisma.user.findUniqueOrThrow({
      where: {
        email,
      },
    });

    const tokens = await prisma.verificationToken.findMany({
      where: {
        userId: user.id,
      },
    });

    expect(tokens).toHaveLength(1);

    expect(tokens[0].tokenHash).toMatch(/^[a-f0-9]{64}$/);

    expect(tokens[0].consumedAt).toBeNull();

    expect(tokens[0].revokedAt).toBeNull();

    expect(tokens[0].expiresAt.getTime()).toBeGreaterThan(Date.now());

    const events = await prisma.outboxEvent.findMany({
      where: {
        aggregateId: user.id,
      },
    });

    expect(events).toHaveLength(1);

    expect(events[0].status).toBe('PENDING');

    expect(events[0].eventType).toBe(
      'identity.email.verification.requested.v1',
    );

    expect(events[0].payload).toMatchObject({
      verificationTokenId: tokens[0].id,

      encryptedToken: {
        version: 1,

        iv: expect.any(String),

        ciphertext: expect.any(String),

        authTag: expect.any(String),
      },
    });

    expect(events[0].payload).not.toHaveProperty('rawToken');
  });

  it('handles concurrent duplicate registrations', async () => {
    const email = createTestEmail();

    const responses = await Promise.all(
      Array.from(
        { length: 5 },

        () => registration.register({ email }),
      ),
    );

    for (const response of responses) {
      expect(response.status).toBe('ACCEPTED');
    }

    const userCount = await prisma.user.count({
      where: {
        email,
      },
    });

    expect(userCount).toBe(1);

    const user = await prisma.user.findUniqueOrThrow({
      where: {
        email,
      },
    });

    const credentialCount = await prisma.credential.count({
      where: {
        userId: user.id,
      },
    });

    const roleCount = await prisma.userRole.count({
      where: {
        userId: user.id,
      },
    });

    const tokenCount = await prisma.verificationToken.count({
      where: {
        userId: user.id,
      },
    });

    const outboxCount = await prisma.outboxEvent.count({
      where: {
        aggregateId: user.id,
      },
    });

    expect(credentialCount).toBe(0);

    expect(roleCount).toBe(0);

    expect(tokenCount).toBe(1);

    expect(outboxCount).toBe(1);
  });
});
