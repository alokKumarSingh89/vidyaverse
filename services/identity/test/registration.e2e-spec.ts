import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import request from 'supertest';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { configureApplication } from '../src/config/app.configuration.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { RateLimitService } from '../src/modules/rate-limit/services/rate-limit.service.js';

describe('Registration API', () => {
  let app: INestApplication;

  let prisma: PrismaService;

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

    const module = await Test.createTestingModule({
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

    app = module.createNestApplication();

    configureApplication(app);

    await app.init();

    prisma = app.get(PrismaService);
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
    await app?.close();
  });

  function createTestEmail(): string {
    const email = `registration-e2e-${randomUUID()}@example.com`;

    testEmails.add(email);

    return email;
  }

  it('accepts valid email-only registration', async () => {
    const email = createTestEmail();

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email })
      .expect(202);

    expect(response.body.status).toBe('ACCEPTED');

    const user = await prisma.user.findUniqueOrThrow({
      where: {
        email,
      },

      include: {
        credential: true,

        roles: true,
      },
    });

    expect(user.status).toBe('PENDING_VERIFICATION');

    expect(user.credential).toBeNull();

    expect(user.roles).toHaveLength(0);
  });

  it('rejects an invalid email', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'invalid-email',
      })
      .expect(400);
  });

  it('rejects a missing email', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({})
      .expect(400);
  });

  it('rejects password establishment before verification', async () => {
    const email = createTestEmail();

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email,

        password: 'attacker-selected-password-123',
      })
      .expect(400);

    const user = await prisma.user.findUnique({
      where: {
        email,
      },
    });

    expect(user).toBeNull();
  });

  it('rejects privilege escalation attempts', async () => {
    const email = createTestEmail();

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email,

        role: 'SUPER_ADMIN',
      })
      .expect(400);

    const user = await prisma.user.findUnique({
      where: {
        email,
      },
    });

    expect(user).toBeNull();
  });

  it('rejects account type assignment before verification', async () => {
    const email = createTestEmail();

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email,

        accountType: 'PARENT',
      })
      .expect(400);
  });

  it('rejects profile establishment before verification', async () => {
    const email = createTestEmail();

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email,

        displayName: 'Unverified Learner',

        adultConfirmed: true,
      })
      .expect(400);
  });

  it('normalizes email addresses', async () => {
    const email = createTestEmail();

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: ` ${email.toUpperCase()} `,
      })
      .expect(202);

    const user = await prisma.user.findUniqueOrThrow({
      where: {
        email,
      },
    });

    expect(user.email).toBe(email);
  });

  it('returns identical responses for new and duplicate registrations', async () => {
    const email = createTestEmail();

    const first = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email })
      .expect(202);

    const duplicate = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email })
      .expect(202);

    expect(duplicate.body).toEqual(first.body);

    expect(
      await prisma.user.count({
        where: {
          email,
        },
      }),
    ).toBe(1);
  });
});
