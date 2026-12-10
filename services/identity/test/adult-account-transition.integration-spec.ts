import { randomUUID } from 'node:crypto';

import { Test } from '@nestjs/testing';

import type { TestingModule } from '@nestjs/testing';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { UserStatus } from '../src/generated/prisma/enums.js';

import type { Prisma } from '../src/generated/prisma/client.js';

import { assertUserAdministrationTestEnvironment } from './helpers/user-administration-permission-test-fixture.js';

describe('Adult account transition database integrity', () => {
  let module: TestingModule;
  let prisma: PrismaService;

  const rollback = new Error('Intentional test rollback');

  beforeAll(async () => {
    assertUserAdministrationTestEnvironment();

    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    await module.init();

    prisma = module.get(PrismaService);
  });

  afterAll(async () => {
    await module?.close();
  });

  async function withRollback(
    callback: (
      transaction: Prisma.TransactionClient,
      childUserId: string,
      actorUserId: string,
    ) => Promise<void>,
  ): Promise<void> {
    await expect(
      prisma.$transaction(async (transaction) => {
        const child = await transaction.user.create({
          data: {
            displayName: 'Transition test child',
            status: UserStatus.PENDING_VERIFICATION,
          },
        });

        await transaction.childProfile.create({
          data: {
            userId: child.id,
          },
        });

        await callback(transaction, child.id, randomUUID());

        throw rollback;
      }),
    ).rejects.toBe(rollback);
  }

  it('creates a pending transition using the existing child identity', async () => {
    await withRollback(async (transaction, childUserId, actorUserId) => {
      const transition = await transaction.adultAccountTransition.create({
        data: {
          childUserId,
          requestedByUserId: actorUserId,
        },
      });

      expect(transition.childUserId).toBe(childUserId);
      expect(transition.status).toBe('REQUESTED');
      expect(transition.resolvedAt).toBeNull();
      expect(transition.resolvedByUserId).toBeNull();
    });
  });

  it('does not change the underlying child account', async () => {
    await withRollback(async (transaction, childUserId, actorUserId) => {
      await transaction.adultAccountTransition.create({
        data: {
          childUserId,
          requestedByUserId: actorUserId,
        },
      });

      const child = await transaction.user.findUniqueOrThrow({
        where: { id: childUserId },
        include: {
          childProfile: true,
          credential: true,
        },
      });

      expect(child.status).toBe(UserStatus.PENDING_VERIFICATION);
      expect(child.email).toBeNull();
      expect(child.credential).toBeNull();
      expect(child.childProfile).not.toBeNull();
    });
  });

  it('allows historical cancellation with resolution metadata', async () => {
    await withRollback(async (transaction, childUserId, actorUserId) => {
      const transition = await transaction.adultAccountTransition.create({
        data: {
          childUserId,
          requestedByUserId: actorUserId,
        },
      });

      const cancelled = await transaction.adultAccountTransition.update({
        where: { id: transition.id },
        data: {
          status: 'CANCELLED',
          resolvedAt: new Date(),
          resolvedByUserId: actorUserId,
          resolutionReason: 'Test cancellation',
        },
      });

      expect(cancelled.status).toBe('CANCELLED');
    });
  });

  it('allows a new request after a previous request is resolved', async () => {
    await withRollback(async (transaction, childUserId, actorUserId) => {
      const first = await transaction.adultAccountTransition.create({
        data: {
          childUserId,
          requestedByUserId: actorUserId,
        },
      });

      await transaction.adultAccountTransition.update({
        where: { id: first.id },
        data: {
          status: 'REJECTED',
          resolvedAt: new Date(),
          resolvedByUserId: actorUserId,
          resolutionReason: 'Test rejection',
        },
      });

      const second = await transaction.adultAccountTransition.create({
        data: {
          childUserId,
          requestedByUserId: actorUserId,
        },
      });

      expect(second.id).not.toBe(first.id);
      expect(second.status).toBe('REQUESTED');
    });
  });

  it('rejects duplicate pending requests', async () => {
    await expect(
      prisma.$transaction(async (transaction) => {
        const child = await transaction.user.create({
          data: {
            displayName: 'Duplicate transition test',
            status: UserStatus.PENDING_VERIFICATION,
          },
        });

        await transaction.childProfile.create({
          data: { userId: child.id },
        });

        const data = {
          childUserId: child.id,
          requestedByUserId: randomUUID(),
        };

        await transaction.adultAccountTransition.create({ data });
        await transaction.adultAccountTransition.create({ data });
      }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('rejects completion even with valid resolution metadata', async () => {
    await expect(
      prisma.$transaction(async (transaction) => {
        const child = await transaction.user.create({
          data: {
            displayName: 'Disabled transition test',
            status: UserStatus.PENDING_VERIFICATION,
          },
        });

        await transaction.childProfile.create({
          data: { userId: child.id },
        });

        const actorUserId = randomUUID();

        const transition = await transaction.adultAccountTransition.create({
          data: {
            childUserId: child.id,
            requestedByUserId: actorUserId,
          },
        });

        await transaction.adultAccountTransition.update({
          where: { id: transition.id },
          data: {
            status: 'COMPLETED',
            resolvedAt: new Date(),
            resolvedByUserId: actorUserId,
            resolutionReason: 'Completion must remain disabled',
          },
        });
      }),
    ).rejects.toThrow(/adult_transition_completion_disabled/);
  });

  it('rejects resolution without required audit metadata', async () => {
    await expect(
      prisma.$transaction(async (transaction) => {
        const child = await transaction.user.create({
          data: {
            displayName: 'Invalid resolution test',
            status: UserStatus.PENDING_VERIFICATION,
          },
        });

        await transaction.childProfile.create({
          data: { userId: child.id },
        });

        const transition = await transaction.adultAccountTransition.create({
          data: {
            childUserId: child.id,
            requestedByUserId: randomUUID(),
          },
        });

        await transaction.adultAccountTransition.update({
          where: { id: transition.id },
          data: {
            status: 'REJECTED',
          },
        });
      }),
    ).rejects.toThrow(/adult_transition_valid_resolution/);
  });
});
