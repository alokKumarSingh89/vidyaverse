import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { PrismaClient } from '../src/generated/prisma/client.js';

import { PrismaPg } from '@prisma/adapter-pg';

import {
  RoleCode,
  SessionStatus,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { AdminSessionManagementRepository } from '../src/modules/user-administration/repositories/admin-session-management.repository.js';

import { createRoleManagementTestUser } from './helpers/role-management-test-fixture.js';

import { assertUserAdministrationTestEnvironment } from './helpers/user-administration-permission-test-fixture.js';

describe('Administrative session management — PostgreSQL', () => {
  let prisma: PrismaClient;

  let target: Awaited<ReturnType<typeof createRoleManagementTestUser>>;

  let unrelated: Awaited<ReturnType<typeof createRoleManagementTestUser>>;

  const userIds: string[] = [];

  const repository = new AdminSessionManagementRepository();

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
    target = await createRoleManagementTestUser(prisma, RoleCode.STUDENT);

    userIds.push(target.userId);

    unrelated = await createRoleManagementTestUser(prisma, RoleCode.STUDENT);

    userIds.push(unrelated.userId);
  });

  afterEach(async () => {
    if (userIds.length === 0) {
      return;
    }

    await prisma.user.deleteMany({
      where: {
        id: { in: userIds },
      },
    });

    userIds.length = 0;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  async function readSession(id: string) {
    return prisma.session.findUniqueOrThrow({
      where: { id },
    });
  }

  it('lists only sessions belonging to the target user', async () => {
    const result = await prisma.$transaction((transaction) =>
      repository.listSessions(transaction, target.userId, 20, 0),
    );

    expect(result.pagination.total).toBe(1);
    expect(result.items).toHaveLength(1);

    expect(result.items[0]?.id).toBe(target.sessionId);

    expect(result.items.some((item) => item.id === unrelated.sessionId)).toBe(
      false,
    );
  });

  it('returns an empty page beyond the final record', async () => {
    const result = await prisma.$transaction((transaction) =>
      repository.listSessions(transaction, target.userId, 20, 100),
    );

    expect(result.items).toHaveLength(0);
    expect(result.pagination.hasMore).toBe(false);
  });

  it('checks real session ownership', async () => {
    await expect(
      prisma.$transaction((transaction) =>
        repository.sessionExists(transaction, target.userId, target.sessionId),
      ),
    ).resolves.toBe(true);

    await expect(
      prisma.$transaction((transaction) =>
        repository.sessionExists(
          transaction,
          target.userId,
          unrelated.sessionId,
        ),
      ),
    ).resolves.toBe(false);
  });

  it('returns false for an unknown session', async () => {
    await expect(
      prisma.$transaction((transaction) =>
        repository.sessionExists(transaction, target.userId, randomUUID()),
      ),
    ).resolves.toBe(false);
  });

  it('persists individual session revocation', async () => {
    const count = await prisma.$transaction((transaction) =>
      repository.revokeSession(transaction, target.userId, target.sessionId),
    );

    expect(count).toBe(1);

    const session = await readSession(target.sessionId);

    expect(session.status).toBe(SessionStatus.REVOKED);
    expect(session.revokedAt).not.toBeNull();
    expect(session.revocationReason).toBe('SECURITY_POLICY');
  });

  it('cannot revoke another user session', async () => {
    const count = await prisma.$transaction((transaction) =>
      repository.revokeSession(transaction, target.userId, unrelated.sessionId),
    );

    expect(count).toBe(0);

    expect((await readSession(unrelated.sessionId)).status).toBe(
      SessionStatus.ACTIVE,
    );
  });

  it('preserves unrelated sessions during revoke-all', async () => {
    const count = await prisma.$transaction((transaction) =>
      repository.revokeAllSessions(transaction, target.userId),
    );

    expect(count).toBe(1);

    expect((await readSession(target.sessionId)).status).toBe(
      SessionStatus.REVOKED,
    );

    expect((await readSession(unrelated.sessionId)).status).toBe(
      SessionStatus.ACTIVE,
    );
  });

  it('supports repeated revocation without changing revokedAt', async () => {
    const revoke = () =>
      prisma.$transaction((transaction) =>
        repository.revokeSession(transaction, target.userId, target.sessionId),
      );

    expect(await revoke()).toBe(1);

    const first = await readSession(target.sessionId);

    expect(await revoke()).toBe(0);

    const second = await readSession(target.sessionId);

    expect(second.revokedAt).toEqual(first.revokedAt);
  });

  it('rolls back session revocation when the transaction fails', async () => {
    await expect(
      prisma.$transaction(async (transaction) => {
        await repository.revokeAllSessions(transaction, target.userId);

        throw new Error('Forced transaction failure');
      }),
    ).rejects.toThrow('Forced transaction failure');

    const session = await readSession(target.sessionId);

    expect(session.status).toBe(SessionStatus.ACTIVE);
    expect(session.revokedAt).toBeNull();
  });

  it('handles concurrent duplicate session revocation', async () => {
    const revoke = () =>
      prisma.$transaction((transaction) =>
        repository.revokeSession(transaction, target.userId, target.sessionId),
      );

    const results = await Promise.all([revoke(), revoke()]);

    expect(results.sort()).toEqual([0, 1]);
  });

  it('does not change the user account status', async () => {
    await prisma.$transaction((transaction) =>
      repository.revokeAllSessions(transaction, target.userId),
    );

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: target.userId },
    });

    expect(user.status).toBe(UserStatus.ACTIVE);
  });
});
