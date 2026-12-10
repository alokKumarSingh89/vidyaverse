import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import {
  GuardianChildRelationshipStatus,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import type { Prisma } from '../src/generated/prisma/client.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

function assertTestEnvironment(): void {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('Test database URL is missing');
  }

  const url = new URL(databaseUrl);

  if (
    process.env.NODE_ENV !== 'test' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== '/identity_test_db' ||
    process.env.OUTBOX_WORKER_ENABLED !== 'false'
  ) {
    throw new Error('Unsafe guardian-child test environment');
  }
}

describe('Guardian-child database foundation', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const rollback = new Error('Rollback test fixture');

  beforeAll(async () => {
    assertTestEnvironment();

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();

    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  async function withFixture(
    callback: (
      tx: Prisma.TransactionClient,
      guardianId: string,
      childId: string,
    ) => Promise<void>,
  ): Promise<void> {
    try {
      await prisma.$transaction(async (tx) => {
        const guardian = await tx.user.create({
          data: {
            email: `guardian-${randomUUID()}@example.test`,
            displayName: 'Guardian fixture',
            status: UserStatus.ACTIVE,
            emailVerifiedAt: new Date(),
          },
        });

        const child = await tx.user.create({
          data: {
            displayName: 'Child fixture',
            status: UserStatus.PENDING_VERIFICATION,
          },
        });

        await tx.childProfile.create({
          data: {
            userId: child.id,
          },
        });

        await callback(tx, guardian.id, child.id);

        throw rollback;
      });
    } catch (error) {
      if (error !== rollback) {
        throw error;
      }
    }
  }

  it('supports child identities without independent email', async () => {
    await withFixture(async (tx, guardianId, childId) => {
      const child = await tx.user.findUniqueOrThrow({
        where: { id: childId },
        include: { credential: true },
      });

      expect(child.email).toBeNull();
      expect(child.credential).toBeNull();
      expect(child.id).not.toBe(guardianId);
    });
  });

  it('creates a guardian-child relationship', async () => {
    await withFixture(async (tx, guardianId, childId) => {
      const relationship = await tx.guardianChildRelationship.create({
        data: {
          guardianUserId: guardianId,
          childUserId: childId,
        },
      });

      expect(relationship.status).toBe(GuardianChildRelationshipStatus.ACTIVE);

      expect(relationship.endedAt).toBeNull();
    });
  });

  it('supports multiple children for one guardian', async () => {
    await withFixture(async (tx, guardianId, childId) => {
      const second = await tx.user.create({
        data: {
          displayName: 'Second child',
        },
      });

      await tx.childProfile.create({
        data: { userId: second.id },
      });

      await tx.guardianChildRelationship.createMany({
        data: [
          {
            guardianUserId: guardianId,
            childUserId: childId,
          },
          {
            guardianUserId: guardianId,
            childUserId: second.id,
          },
        ],
      });

      expect(
        await tx.guardianChildRelationship.count({
          where: { guardianUserId: guardianId },
        }),
      ).toBe(2);
    });
  });

  it('rejects duplicate guardian-child relationships', async () => {
    await expect(
      withFixture(async (tx, guardianId, childId) => {
        const data = {
          guardianUserId: guardianId,
          childUserId: childId,
        };

        await tx.guardianChildRelationship.create({ data });
        await tx.guardianChildRelationship.create({ data });
      }),
    ).rejects.toThrow();
  });

  it('rejects self relationships', async () => {
    await expect(
      withFixture(async (tx, _guardianId, childId) => {
        await tx.guardianChildRelationship.create({
          data: {
            guardianUserId: childId,
            childUserId: childId,
          },
        });
      }),
    ).rejects.toThrow();
  });

  it('rejects relationships to ordinary non-child users', async () => {
    await expect(
      withFixture(async (tx, guardianId) => {
        const ordinary = await tx.user.create({
          data: { displayName: 'Ordinary fixture' },
        });

        await tx.guardianChildRelationship.create({
          data: {
            guardianUserId: guardianId,
            childUserId: ordinary.id,
          },
        });
      }),
    ).rejects.toThrow();
  });

  it('rejects ended relationships without termination metadata', async () => {
    await expect(
      withFixture(async (tx, guardianId, childId) => {
        await tx.guardianChildRelationship.create({
          data: {
            guardianUserId: guardianId,
            childUserId: childId,
            status: GuardianChildRelationshipStatus.ENDED,
          },
        });
      }),
    ).rejects.toThrow();
  });

  it('rejects active relationships with termination metadata', async () => {
    await expect(
      withFixture(async (tx, guardianId, childId) => {
        await tx.guardianChildRelationship.create({
          data: {
            guardianUserId: guardianId,
            childUserId: childId,
            endedAt: new Date(),
          },
        });
      }),
    ).rejects.toThrow();
  });

  it('preserves child identity when a relationship ends', async () => {
    await withFixture(async (tx, guardianId, childId) => {
      const relationship = await tx.guardianChildRelationship.create({
        data: {
          guardianUserId: guardianId,
          childUserId: childId,
        },
      });

      await tx.guardianChildRelationship.update({
        where: { id: relationship.id },
        data: {
          status: GuardianChildRelationshipStatus.ENDED,
          endedAt: new Date(relationship.createdAt.getTime() + 1000),
        },
      });

      expect(
        await tx.childProfile.findUnique({
          where: { userId: childId },
        }),
      ).not.toBeNull();
    });
  });

  it('protects guardian relationship history from cascading deletion', async () => {
    await expect(
      withFixture(async (tx, guardianId, childId) => {
        await tx.guardianChildRelationship.create({
          data: {
            guardianUserId: guardianId,
            childUserId: childId,
          },
        });

        await tx.user.delete({
          where: { id: guardianId },
        });
      }),
    ).rejects.toThrow();
  });

  it('protects child profiles from physical user deletion', async () => {
    await expect(
      withFixture(async (tx, _guardianId, childId) => {
        await tx.user.delete({
          where: { id: childId },
        });
      }),
    ).rejects.toThrow();
  });
});
