import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client.js';

import {
  AccountLifecycleAction,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { AccountLifecycleAuditService } from '../src/modules/user-administration/services/account-lifecycle-audit.service.js';

import { AccountLifecycleAuditReadRepository } from '../src/modules/user-administration/repositories/account-lifecycle-audit-read.repository.js';

import { assertUserAdministrationTestEnvironment } from './helpers/user-administration-permission-test-fixture.js';

describe('Account lifecycle audit — PostgreSQL', () => {
  let prisma: PrismaClient;

  const actor = {
    userId: randomUUID(),
    sessionId: randomUUID(),
  };

  const targetUserId = randomUUID();
  const targetSessionId = randomUUID();

  const reason = 'Account security integration test';

  const audit = new AccountLifecycleAuditService();

  const repository = new AccountLifecycleAuditReadRepository();

  beforeAll(async () => {
    assertUserAdministrationTestEnvironment();

    prisma = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: process.env.DATABASE_URL!,
      }),
    });

    await prisma.$connect();
  });

  afterEach(async () => {
    await prisma.accountLifecycleAuditEvent.deleteMany({
      where: {
        actorUserId: actor.userId,
        targetUserId,
      },
    });
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  function recordSuspension() {
    return prisma.$transaction((transaction) =>
      audit.recordSuspension(
        transaction,
        {
          actor,
          targetUserId,
          reason,
        },
        {
          success: true,
          userId: targetUserId,
          previousStatus: UserStatus.ACTIVE,
          status: UserStatus.SUSPENDED,
          changed: true,
          revokedSessions: 2,
        },
      ),
    );
  }

  function recordReactivation() {
    return prisma.$transaction((transaction) =>
      audit.recordReactivation(
        transaction,
        {
          actor,
          targetUserId,
          reason,
        },
        {
          success: true,
          userId: targetUserId,
          previousStatus: UserStatus.SUSPENDED,
          status: UserStatus.ACTIVE,
          changed: true,
          revokedSessions: 0,
        },
      ),
    );
  }

  function recordSessionRevocation(count = 1) {
    return prisma.$transaction((transaction) =>
      audit.recordSessionRevocation(
        transaction,
        {
          actor,
          targetUserId,
          sessionId: targetSessionId,
          reason,
        },
        {
          success: true,
          userId: targetUserId,
          sessionId: targetSessionId,
          previousStatus: UserStatus.ACTIVE,
          status: UserStatus.ACTIVE,
          changed: count > 0,
          revokedSessions: count,
        },
      ),
    );
  }

  function readEvents() {
    return prisma.accountLifecycleAuditEvent.findMany({
      where: {
        actorUserId: actor.userId,
        targetUserId,
      },
    });
  }

  it('persists suspension audit events', async () => {
    await recordSuspension();

    const events = await readEvents();

    expect(events).toHaveLength(1);

    expect(events[0]).toMatchObject({
      action: AccountLifecycleAction.ACCOUNT_SUSPENDED,
      actorUserId: actor.userId,
      actorSessionId: actor.sessionId,
      targetUserId,
      previousStatus: UserStatus.ACTIVE,
      resultingStatus: UserStatus.SUSPENDED,
      reason,
      changed: true,
      revokedSessions: 2,
      targetSessionId: null,
    });
  });

  it('persists reactivation audit events', async () => {
    await recordReactivation();

    const events = await readEvents();

    expect(events).toHaveLength(1);

    expect(events[0]).toMatchObject({
      action: AccountLifecycleAction.ACCOUNT_REACTIVATED,
      previousStatus: UserStatus.SUSPENDED,
      resultingStatus: UserStatus.ACTIVE,
      changed: true,
      revokedSessions: 0,
    });
  });

  it('persists individual session revocation', async () => {
    await recordSessionRevocation();

    const events = await readEvents();

    expect(events).toHaveLength(1);

    expect(events[0]).toMatchObject({
      action: AccountLifecycleAction.SESSIONS_REVOKED,
      targetSessionId,
      previousStatus: UserStatus.ACTIVE,
      resultingStatus: UserStatus.ACTIVE,
      changed: true,
      revokedSessions: 1,
    });
  });

  it('persists idempotent session revocation', async () => {
    await recordSessionRevocation(0);

    const events = await readEvents();

    expect(events).toHaveLength(1);

    expect(events[0]).toMatchObject({
      changed: false,
      revokedSessions: 0,
      targetSessionId,
    });
  });

  it('rejects invalid individual session revocation counts', async () => {
    await expect(recordSessionRevocation(2)).rejects.toThrow();

    expect(await readEvents()).toHaveLength(0);
  });

  it('filters by lifecycle action', async () => {
    await recordSuspension();
    await recordReactivation();
    await recordSessionRevocation();

    const result = await prisma.$transaction((transaction) =>
      repository.list(
        transaction,
        {
          targetUserId,
          action: AccountLifecycleAction.ACCOUNT_SUSPENDED,
        },
        20,
        0,
      ),
    );

    expect(result.pagination.total).toBe(1);

    expect(result.items[0]?.action).toBe(
      AccountLifecycleAction.ACCOUNT_SUSPENDED,
    );
  });

  it('filters by actor and target session', async () => {
    await recordSuspension();
    await recordSessionRevocation();

    const result = await prisma.$transaction((transaction) =>
      repository.list(
        transaction,
        {
          actorUserId: actor.userId,
          targetUserId,
          targetSessionId,
        },
        20,
        0,
      ),
    );

    expect(result.items).toHaveLength(1);

    expect(result.items[0]?.targetSessionId).toBe(targetSessionId);
  });

  it('returns empty results for unknown targets', async () => {
    await recordSuspension();

    const result = await prisma.$transaction((transaction) =>
      repository.list(
        transaction,
        {
          targetUserId: randomUUID(),
        },
        20,
        0,
      ),
    );

    expect(result.items).toHaveLength(0);
    expect(result.pagination.total).toBe(0);
    expect(result.pagination.hasMore).toBe(false);
  });

  it('returns deterministic paginated results', async () => {
    await recordSuspension();
    await recordReactivation();
    await recordSessionRevocation();

    const result = await prisma.$transaction(async (transaction) => {
      const first = await repository.list(transaction, { targetUserId }, 2, 0);

      const second = await repository.list(transaction, { targetUserId }, 2, 2);

      return { first, second };
    });

    expect(result.first.items).toHaveLength(2);
    expect(result.first.pagination.total).toBe(3);
    expect(result.first.pagination.hasMore).toBe(true);

    expect(result.second.items).toHaveLength(1);
    expect(result.second.pagination.hasMore).toBe(false);

    const ids = [...result.first.items, ...result.second.items].map(
      (item) => item.id,
    );

    expect(new Set(ids).size).toBe(3);
  });

  it('rolls back audit events on transaction failure', async () => {
    await expect(
      prisma.$transaction(async (transaction) => {
        await audit.recordSuspension(
          transaction,
          {
            actor,
            targetUserId,
            reason,
          },
          {
            success: true,
            userId: targetUserId,
            previousStatus: UserStatus.ACTIVE,
            status: UserStatus.SUSPENDED,
            changed: true,
            revokedSessions: 1,
          },
        );

        throw new Error('Forced audit rollback');
      }),
    ).rejects.toThrow('Forced audit rollback');

    expect(await readEvents()).toHaveLength(0);
  });
});
