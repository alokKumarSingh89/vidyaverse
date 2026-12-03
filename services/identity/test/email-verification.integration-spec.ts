import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import { Test } from '@nestjs/testing';

import type { TestingModule } from '@nestjs/testing';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { VerificationTokenService } from '../src/modules/auth/services/verification-token.service.js';

import { EmailVerificationService } from '../src/modules/auth/services/email-verification.service.js';

describe('Email verification integration', () => {
  let module: TestingModule;

  let prisma: PrismaService;

  let tokens: VerificationTokenService;

  let verification: EmailVerificationService;

  const userIds: string[] = [];

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    await module.init();

    prisma = module.get(PrismaService);

    tokens = module.get(VerificationTokenService);

    verification = module.get(EmailVerificationService);
  });

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.user.deleteMany({
          where: {
            id: {
              in: userIds,
            },
          },
        });
      }
    } finally {
      await module?.close();
    }
  });

  async function createFixture(expired = false) {
    const user = await prisma.user.create({
      data: {
        email: `${randomUUID()}@example.com`,

        displayName: 'Verification Test',
      },
    });

    userIds.push(user.id);

    const token = tokens.generate();

    const record = await prisma.verificationToken.create({
      data: {
        userId: user.id,

        tokenHash: token.tokenHash,

        expiresAt: expired ? new Date(Date.now() - 1000) : token.expiresAt,
      },
    });

    return {
      user,

      record,

      rawToken: token.rawToken,
    };
  }

  it('activates a pending account', async () => {
    const fixture = await createFixture();

    await expect(verification.verify(fixture.rawToken)).resolves.toEqual({
      status: 'VERIFIED',
    });

    const user = await prisma.user.findUniqueOrThrow({
      where: {
        id: fixture.user.id,
      },
    });

    expect(user.status).toBe('ACTIVE');

    expect(user.emailVerifiedAt).not.toBeNull();
  });

  it('consumes the verification token', async () => {
    const fixture = await createFixture();

    await verification.verify(fixture.rawToken);

    const token = await prisma.verificationToken.findUniqueOrThrow({
      where: {
        id: fixture.record.id,
      },
    });

    expect(token.consumedAt).not.toBeNull();
  });

  it('rejects reuse of a consumed token', async () => {
    const fixture = await createFixture();

    await verification.verify(fixture.rawToken);

    await expect(verification.verify(fixture.rawToken)).rejects.toThrow(
      'Verification link is invalid or expired',
    );
  });

  it('rejects an expired token', async () => {
    const fixture = await createFixture(true);

    await expect(verification.verify(fixture.rawToken)).rejects.toThrow(
      'Verification link is invalid or expired',
    );

    const user = await prisma.user.findUniqueOrThrow({
      where: {
        id: fixture.user.id,
      },
    });

    expect(user.status).toBe('PENDING_VERIFICATION');
  });

  it('rejects an unknown token', async () => {
    await expect(
      verification.verify(tokens.generate().rawToken),
    ).rejects.toThrow('Verification link is invalid or expired');
  });

  it('allows only one concurrent verification', async () => {
    const fixture = await createFixture();

    const results = await Promise.allSettled([
      verification.verify(fixture.rawToken),

      verification.verify(fixture.rawToken),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);

    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);
  });

  it('revokes other outstanding tokens', async () => {
    const fixture = await createFixture();

    const second = tokens.generate();

    const secondRecord = await prisma.verificationToken.create({
      data: {
        userId: fixture.user.id,

        tokenHash: second.tokenHash,

        expiresAt: second.expiresAt,
      },
    });

    await verification.verify(fixture.rawToken);

    const revoked = await prisma.verificationToken.findUniqueOrThrow({
      where: {
        id: secondRecord.id,
      },
    });

    expect(revoked.revokedAt).not.toBeNull();
  });
});
