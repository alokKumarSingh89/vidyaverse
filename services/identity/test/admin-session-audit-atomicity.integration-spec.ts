import 'reflect-metadata';

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client.js';

import {
  RoleCode,
  UserStatus,
  SessionStatus,
  AccountLifecycleAction,
} from '../src/generated/prisma/enums.js';

import { AdminSessionManagementRepository } from '../src/modules/user-administration/repositories/admin-session-management.repository.js';

import { AccountLifecycleAuditService } from '../src/modules/user-administration/services/account-lifecycle-audit.service.js';

import { createRoleManagementTestUser } from './helpers/role-management-test-fixture.js';

import { assertUserAdministrationTestEnvironment } from './helpers/user-administration-permission-test-fixture.js';

describe('Administrative session audit atomicity', () => {
  let prisma: PrismaClient;

  type TestUser = Awaited<ReturnType<typeof createRoleManagementTestUser>>;

  let actor: TestUser;
  let target: TestUser;

  const userIds: string[] = [];

  const repository = new AdminSessionManagementRepository();

  const audit = new AccountLifecycleAuditService();

  beforeAll(async () => {
    assertUserAdministrationTestEnvironment();

    prisma = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: process.env.DATABASE_URL!,
      }),
    });

    await prisma.$connect();
  });

  beforeEach(async () => {
    actor = await createRoleManagementTestUser(prisma, RoleCode.ADMIN);

    userIds.push(actor.userId);

    target = await createRoleManagementTestUser(prisma, RoleCode.STUDENT);

    userIds.push(target.userId);
  });

  afterEach(async () => {
    if (userIds.length === 0) {
      return;
    }

    await prisma.$transaction(async (transaction) => {
      await transaction.accountLifecycleAuditEvent.deleteMany({
        where: {
          actorUserId: { in: userIds },
          targetUserId: { in: userIds },
        },
      });

      await transaction.user.deleteMany({
        where: {
          id: { in: userIds },
        },
      });
    });

    userIds.length = 0;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  function revokeAndAudit(forceInvalidAudit = false, forceRollback = false) {
    return prisma.$transaction(async (transaction) => {
      const count = await repository.revokeSession(
        transaction,
        target.userId,
        target.sessionId,
      );

      await audit.recordSessionRevocation(
        transaction,
        {
          actor: {
            userId: actor.userId,
            sessionId: actor.sessionId,
          },
          targetUserId: target.userId,
          sessionId: target.sessionId,
          reason: 'Administrative security investigation',
        },
        {
          success: true,
          userId: target.userId,
          sessionId: target.sessionId,
          previousStatus: UserStatus.ACTIVE,
          status: UserStatus.ACTIVE,
          changed: count > 0,
          revokedSessions: forceInvalidAudit ? 2 : count,
        },
      );

      if (forceRollback) {
        throw new Error('Forced atomicity rollback');
      }

      return count;
    });
  }

  function readSession() {
    return prisma.session.findUniqueOrThrow({
      where: { id: target.sessionId },
    });
  }

  function readEvents() {
    return prisma.accountLifecycleAuditEvent.findMany({
      where: {
        actorUserId: actor.userId,
        targetUserId: target.userId,
      },
    });
  }

  it('commits session revocation and audit together', async () => {
    expect(await revokeAndAudit()).toBe(1);

    const session = await readSession();
    const events = await readEvents();

    expect(session.status).toBe(SessionStatus.REVOKED);

    expect(events).toHaveLength(1);

    expect(events[0]).toMatchObject({
      action: AccountLifecycleAction.SESSIONS_REVOKED,
      targetSessionId: target.sessionId,
      changed: true,
      revokedSessions: 1,
    });
  });

  it('rolls back session revocation when audit insertion fails', async () => {
    await expect(revokeAndAudit(true)).rejects.toThrow();

    const session = await readSession();

    expect(session.status).toBe(SessionStatus.ACTIVE);
    expect(session.revokedAt).toBeNull();

    expect(await readEvents()).toHaveLength(0);
  });

  it('rolls back both writes after successful audit insertion', async () => {
    await expect(revokeAndAudit(false, true)).rejects.toThrow(
      'Forced atomicity rollback',
    );

    expect((await readSession()).status).toBe(SessionStatus.ACTIVE);

    expect(await readEvents()).toHaveLength(0);
  });

  it('allows successful retry after transaction rollback', async () => {
    await expect(revokeAndAudit(true)).rejects.toThrow();

    expect(await revokeAndAudit()).toBe(1);

    expect((await readSession()).status).toBe(SessionStatus.REVOKED);

    expect(await readEvents()).toHaveLength(1);
  });

  it('preserves the administrative actor session', async () => {
    await revokeAndAudit();

    const actorSession = await prisma.session.findUniqueOrThrow({
      where: { id: actor.sessionId },
    });

    expect(actorSession.status).toBe(SessionStatus.ACTIVE);
  });

  it('records concurrent duplicate revocations consistently', async () => {
    const results = await Promise.all([revokeAndAudit(), revokeAndAudit()]);

    expect(results.sort()).toEqual([0, 1]);

    const events = await readEvents();

    expect(events).toHaveLength(2);

    expect(events.filter((event) => event.changed)).toHaveLength(1);

    expect(events.filter((event) => !event.changed)).toHaveLength(1);

    expect(
      events.reduce((total, event) => total + event.revokedSessions, 0),
    ).toBe(1);
  });
});
