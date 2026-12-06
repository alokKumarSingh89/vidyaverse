import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import { Test } from '@nestjs/testing';

import type { TestingModule } from '@nestjs/testing';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { EmailVerificationService } from '../src/modules/auth/services/email-verification.service.js';

import { VerificationTokenService } from '../src/modules/auth/services/verification-token.service.js';

import { PasswordService } from '../src/modules/auth/services/password.service.js';

import { RegistrationAccountType } from '../src/modules/auth/dto/register.dto.js';

import type { VerifyEmailDto } from '../src/modules/auth/dto/verify-email.dto.js';

describe('Secure account activation integration', () => {
  let module: TestingModule;

  let prisma: PrismaService;

  let verification: EmailVerificationService;

  let tokens: VerificationTokenService;

  let passwords: PasswordService;

  const userIds: string[] = [];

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

    verification = module.get(EmailVerificationService);

    tokens = module.get(VerificationTokenService);

    passwords = module.get(PasswordService);
  });

  afterEach(async () => {
    if (!prisma || userIds.length === 0) {
      return;
    }

    await prisma.outboxEvent.deleteMany({
      where: {
        aggregateId: {
          in: userIds,
        },
      },
    });

    await prisma.user.deleteMany({
      where: {
        id: {
          in: userIds,
        },
      },
    });

    userIds.length = 0;
  });

  afterAll(async () => {
    await module?.close();
  });

  async function createPendingUser(expired = false) {
    const user = await prisma.user.create({
      data: {
        email: `activation-${randomUUID()}@example.com`,

        displayName: 'Pending learner',

        status: 'PENDING_VERIFICATION',
      },
    });

    userIds.push(user.id);

    const generated = tokens.generate();

    const token = await prisma.verificationToken.create({
      data: {
        userId: user.id,

        tokenHash: generated.tokenHash,

        expiresAt: expired ? new Date(Date.now() - 1000) : generated.expiresAt,
      },
    });

    const dto: VerifyEmailDto = {
      token: generated.rawToken,

      displayName: 'Verified Learner',

      password: 'verified-owner-password-123',

      accountType: RegistrationAccountType.ADULT_LEARNER,

      adultConfirmed: true,
    };

    return {
      user,

      token,

      dto,
    };
  }

  it('activates a pending account and establishes its credential', async () => {
    const { user, dto } = await createPendingUser();

    await expect(verification.verify(dto)).resolves.toEqual({
      status: 'VERIFIED',
    });

    const activated = await prisma.user.findUniqueOrThrow({
      where: {
        id: user.id,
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

    expect(activated.status).toBe('ACTIVE');

    expect(activated.emailVerifiedAt).not.toBeNull();

    expect(activated.displayName).toBe(dto.displayName);

    expect(activated.roles.map((item) => item.role.code)).toEqual(['STUDENT']);

    expect(activated.credential).not.toBeNull();

    expect(
      await passwords.verify(
        dto.password,

        activated.credential!.passwordHash,
      ),
    ).toBe(true);
  });

  it('replaces credentials established by the legacy pending flow', async () => {
    const { user, dto } = await createPendingUser();

    const previousPassword = 'attacker-selected-password-123';

    await prisma.credential.create({
      data: {
        userId: user.id,

        passwordHash: await passwords.hash(previousPassword),
      },
    });

    const oldRole = await prisma.role.findUniqueOrThrow({
      where: {
        code: 'PARENT',
      },
    });

    await prisma.userRole.create({
      data: {
        userId: user.id,

        roleId: oldRole.id,
      },
    });

    await verification.verify(dto);

    const credential = await prisma.credential.findUniqueOrThrow({
      where: {
        userId: user.id,
      },
    });

    expect(
      await passwords.verify(
        previousPassword,

        credential.passwordHash,
      ),
    ).toBe(false);

    expect(
      await passwords.verify(
        dto.password,

        credential.passwordHash,
      ),
    ).toBe(true);

    const roles = await prisma.userRole.findMany({
      where: {
        userId: user.id,
      },

      include: {
        role: true,
      },
    });

    expect(roles.map((item) => item.role.code)).toEqual(['STUDENT']);
  });

  it('consumes the verification token', async () => {
    const { token, dto } = await createPendingUser();

    await verification.verify(dto);

    const stored = await prisma.verificationToken.findUniqueOrThrow({
      where: {
        id: token.id,
      },
    });

    expect(stored.consumedAt).not.toBeNull();
  });

  it('rejects reuse of an already consumed token', async () => {
    const { dto } = await createPendingUser();

    await verification.verify(dto);

    await expect(verification.verify(dto)).rejects.toThrow(
      'Verification link is invalid or expired',
    );
  });

  it('rejects expired tokens without creating credentials', async () => {
    const { user, dto } = await createPendingUser(true);

    await expect(verification.verify(dto)).rejects.toThrow(
      'Verification link is invalid or expired',
    );

    expect(
      await prisma.credential.findUnique({
        where: {
          userId: user.id,
        },
      }),
    ).toBeNull();
  });

  it('allows only one concurrent activation', async () => {
    const { user, dto } = await createPendingUser();

    const results = await Promise.allSettled([
      verification.verify(dto),

      verification.verify({
        ...dto,

        password: 'another-owner-password-123',
      }),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);

    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);

    expect(
      await prisma.credential.count({
        where: {
          userId: user.id,
        },
      }),
    ).toBe(1);
  });

  it('assigns the parent role when selected by the token holder', async () => {
    const { user, dto } = await createPendingUser();

    await verification.verify({
      ...dto,

      accountType: RegistrationAccountType.PARENT,
    });

    const roles = await prisma.userRole.findMany({
      where: {
        userId: user.id,
      },

      include: {
        role: true,
      },
    });

    expect(roles.map((item) => item.role.code)).toEqual(['PARENT']);
  });

  it('revokes other unused verification tokens', async () => {
    const { user, dto } = await createPendingUser();

    const generated = tokens.generate();

    const otherToken = await prisma.verificationToken.create({
      data: {
        userId: user.id,

        tokenHash: generated.tokenHash,

        expiresAt: generated.expiresAt,
      },
    });

    await verification.verify(dto);

    const stored = await prisma.verificationToken.findUniqueOrThrow({
      where: {
        id: otherToken.id,
      },
    });

    expect(stored.revokedAt).not.toBeNull();
  });
});
