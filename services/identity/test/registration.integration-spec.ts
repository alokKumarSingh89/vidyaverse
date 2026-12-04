import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import { Test } from '@nestjs/testing';

import type { TestingModule } from '@nestjs/testing';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { RegistrationService } from '../src/modules/auth/services/registration.service.js';

import { PasswordService } from '../src/modules/auth/services/password.service.js';

import { RegistrationAccountType } from '../src/modules/auth/dto/register.dto.js';

import { seedAuthorization } from '../prisma/seed/authorization.seed.js';
import { RateLimitService } from '../src/modules/rate-limit/services/rate-limit.service.js';

describe('Registration integration', () => {
  let module: TestingModule;

  let prisma: PrismaService;

  let registration: RegistrationService;

  let passwords: PasswordService;

  const email = `registration-${randomUUID()}@example.com`;

  const parentEmail = `parent-${randomUUID()}@example.com`;

  const concurrentEmail = `concurrent-${randomUUID()}@example.com`;

  const password = 'learning-is-a-journey';

  beforeAll(async () => {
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

    registration = module.get(RegistrationService);

    passwords = module.get(PasswordService);

    await seedAuthorization(prisma);
  });

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.user.deleteMany({
          where: {
            email: {
              in: [email, parentEmail, concurrentEmail],
            },
          },
        });
      }
    } finally {
      await module?.close();
    }
  });

  it('creates a learner with credential and role', async () => {
    await registration.register({
      displayName: 'Integration Learner',

      email,

      password,

      accountType: RegistrationAccountType.ADULT_LEARNER,

      adultConfirmed: true,
    });

    const user = await prisma.user.findUniqueOrThrow({
      where: { email },

      include: {
        credential: true,

        roles: {
          include: {
            role: true,
          },
        },
      },
    });

    expect(user.status).toBe('PENDING_VERIFICATION');

    expect(user.roles.map((item) => item.role.code)).toEqual(['STUDENT']);

    expect(user.credential).not.toBeNull();

    expect(
      await passwords.verify(password, user.credential!.passwordHash),
    ).toBe(true);
  });

  it('creates a parent account', async () => {
    await registration.register({
      displayName: 'Integration Parent',

      email: parentEmail,

      password,

      accountType: RegistrationAccountType.PARENT,

      adultConfirmed: true,
    });

    const user = await prisma.user.findUniqueOrThrow({
      where: {
        email: parentEmail,
      },

      include: {
        roles: {
          include: {
            role: true,
          },
        },
      },
    });

    expect(user.roles.map((item) => item.role.code)).toEqual(['PARENT']);
  });

  it('handles concurrent duplicate registrations', async () => {
    const dto = {
      displayName: 'Concurrent Learner',

      email: concurrentEmail,

      password,

      accountType: RegistrationAccountType.ADULT_LEARNER,

      adultConfirmed: true,
    };

    const results = await Promise.all([
      registration.register(dto),

      registration.register({
        ...dto,

        email: concurrentEmail.toUpperCase(),
      }),
    ]);

    expect(results[0]).toEqual(results[1]);

    const count = await prisma.user.count({
      where: {
        email: concurrentEmail,
      },
    });

    expect(count).toBe(1);
  });
});
