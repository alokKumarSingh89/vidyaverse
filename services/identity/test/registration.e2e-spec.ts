import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import request from 'supertest';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { configureApplication } from '../src/config/app.configuration.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { seedAuthorization } from '../prisma/seed/authorization.seed.js';
import { RateLimitService } from '../src/modules/rate-limit/services/rate-limit.service.js';
import { createRateLimitMock } from './helpers/rate-limit.mock.js';

describe('Registration API', () => {
  let app: INestApplication;

  let prisma: PrismaService;

  const email = `e2e-${randomUUID()}@example.com`;

  const payload = {
    displayName: 'E2E Learner',

    email,

    password: 'learning-is-a-journey',

    accountType: 'ADULT_LEARNER',

    adultConfirmed: true,
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(RateLimitService)
      .useValue(createRateLimitMock())
      .compile();

    app = module.createNestApplication();

    configureApplication(app);

    await app.init();

    prisma = app.get(PrismaService);

    await seedAuthorization(prisma);
  });

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.user.deleteMany({
          where: { email },
        });
      }
    } finally {
      await app?.close();
    }
  });

  it('accepts valid registration', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(payload)
      .expect(202);

    expect(response.body.status).toBe('ACCEPTED');
  });

  it('rejects an invalid email', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        ...payload,

        email: 'invalid-email',
      })
      .expect(400);
  });

  it('rejects a short password', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        ...payload,

        password: 'short',
      })
      .expect(400);
  });

  it('rejects privilege escalation attempts', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        ...payload,

        role: 'SUPER_ADMIN',
      })
      .expect(400);
  });

  it('rejects unsupported account types', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        ...payload,

        accountType: 'ADMIN',
      })
      .expect(400);
  });

  it('requires an adult eligibility declaration', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        ...payload,

        adultConfirmed: false,
      })
      .expect(400);
  });
});
