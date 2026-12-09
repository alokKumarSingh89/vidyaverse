import { randomUUID } from 'node:crypto';

import { CredentialVerificationService } from '../src/modules/auth/services/credential-verification.service.js';

import { PasswordService } from '../src/modules/auth/services/password.service.js';

import { LoginService } from '../src/modules/auth/services/login.service.js';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import request from 'supertest';

import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { AppModule } from '../src/app.module.js';

import { configureApplication } from '../src/config/app.configuration.js';

import {
  AccountLifecycleAction,
  ClientType,
  RoleCode,
  SessionStatus,
  SessionRevocationReason,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { AccessTokenService } from '../src/modules/token/services/access-token.service.js';

import { AccountLifecycleAuditService } from '../src/modules/user-administration/services/account-lifecycle-audit.service.js';

import { IDENTITY_PERMISSION } from '../src/modules/authorization/constants/permission.constants.js';

import { seedAuthorization } from '../prisma/seed/authorization.seed.js';

import {
  createAuthenticatedTestUser,
  type AuthenticatedTestUser,
} from './helpers/admin-auth-test-fixture.js';

import {
  assertUserAdministrationTestEnvironment,
  enableTestUserAdministrationPermissions,
} from './helpers/user-administration-permission-test-fixture.js';

describe('Real administrative account lifecycle E2E', () => {
  let app: INestApplication;

  let prisma: PrismaService;

  let sessions: SessionService;

  let tokens: AccessTokenService;

  let audit: AccountLifecycleAuditService;

  let restorePermissions: (() => Promise<void>) | undefined;

  const createdUserIds = new Set<string>();

  const baseUrl = '/api/v1/admin/users';

  const auditEndpoint = '/api/v1/admin/account-lifecycle-audit';

  const authorizationEndpoint = '/api/v1/users/me/authorization';

  const reason = 'Administrative account security investigation';

  function assertEnvironment(): void {
    assertUserAdministrationTestEnvironment();

    if (
      !process.env.REDIS_URL ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error('Isolated E2E configuration required');
    }

    const redis = new URL(process.env.REDIS_URL);

    if (
      redis.protocol !== 'redis:' ||
      !['localhost', '127.0.0.1', '[::1]'].includes(redis.hostname) ||
      redis.pathname !== '/1' ||
      redis.search ||
      redis.hash
    ) {
      throw new Error('Unsafe Redis configuration');
    }
  }

  async function createUser(
    ...roles: RoleCode[]
  ): Promise<AuthenticatedTestUser> {
    const user = await createAuthenticatedTestUser(
      prisma,
      sessions,
      tokens,
      roles,
    );

    createdUserIds.add(user.userId);

    return user;
  }

  function authorization(user: AuthenticatedTestUser): string {
    return `Bearer ${user.accessToken}`;
  }

  function suspend(
    actor: AuthenticatedTestUser,
    targetUserId: string,
    suspensionReason = reason,
  ) {
    return request(app.getHttpServer())
      .post(`${baseUrl}/${targetUserId}/suspend`)
      .set('Authorization', authorization(actor))
      .send({ reason: suspensionReason });
  }

  function reactivate(
    actor: AuthenticatedTestUser,
    targetUserId: string,
    reactivationReason = reason,
  ) {
    return request(app.getHttpServer())
      .post(`${baseUrl}/${targetUserId}/reactivate`)
      .set('Authorization', authorization(actor))
      .send({ reason: reactivationReason });
  }

  function readAccount(userId: string) {
    return prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
  }

  function readSession(sessionId: string) {
    return prisma.session.findUniqueOrThrow({
      where: { id: sessionId },
    });
  }

  function readAudit(actorUserId: string, targetUserId: string) {
    return prisma.accountLifecycleAuditEvent.findMany({
      where: {
        actorUserId,
        targetUserId,
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  async function cleanupUsers(): Promise<void> {
    const ids = [...createdUserIds];

    if (!prisma || ids.length === 0) {
      return;
    }

    await prisma.$transaction([
      prisma.accountLifecycleAuditEvent.deleteMany({
        where: {
          OR: [{ actorUserId: { in: ids } }, { targetUserId: { in: ids } }],
        },
      }),

      prisma.securityAuditEvent.deleteMany({
        where: {
          OR: [{ actorUserId: { in: ids } }, { targetUserId: { in: ids } }],
        },
      }),

      prisma.user.deleteMany({
        where: {
          id: { in: ids },
        },
      }),
    ]);

    createdUserIds.clear();
  }

  beforeAll(async () => {
    assertEnvironment();

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();

    configureApplication(app);

    await app.init();

    prisma = app.get(PrismaService);

    sessions = app.get(SessionService);

    tokens = app.get(AccessTokenService);

    audit = app.get(AccountLifecycleAuditService);

    await seedAuthorization(prisma);

    restorePermissions = await enableTestUserAdministrationPermissions(prisma);
  });

  afterEach(async () => {
    vi.restoreAllMocks();

    await cleanupUsers();
  });

  afterAll(async () => {
    try {
      await cleanupUsers();
    } finally {
      try {
        await restorePermissions?.();
      } finally {
        await app?.close();
      }
    }
  });

  describe('Authentication and authorization', () => {
    it('rejects unauthenticated suspension', async () => {
      await request(app.getHttpServer())
        .post(`${baseUrl}/${randomUUID()}/suspend`)
        .send({ reason })
        .expect(401);
    });

    it('rejects invalid JWT', async () => {
      await request(app.getHttpServer())
        .post(`${baseUrl}/${randomUUID()}/suspend`)
        .set('Authorization', 'Bearer invalid-token')
        .send({ reason })
        .expect(401);
    });

    it('rejects ordinary users', async () => {
      const student = await createUser(RoleCode.STUDENT);

      const target = await createUser(RoleCode.STUDENT);

      await suspend(student, target.userId).expect(403);

      expect((await readAccount(target.userId)).status).toBe(UserStatus.ACTIVE);
    });

    it('rejects administrative self-suspension', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      await suspend(admin, admin.userId).expect(403);

      expect((await readAccount(admin.userId)).status).toBe(UserStatus.ACTIVE);
    });

    it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
      'prevents ADMIN from suspending %s',
      async (role) => {
        const admin = await createUser(RoleCode.ADMIN);

        const target = await createUser(role);

        await suspend(admin, target.userId).expect(403);

        expect((await readAccount(target.userId)).status).toBe(
          UserStatus.ACTIVE,
        );

        expect(await readAudit(admin.userId, target.userId)).toHaveLength(0);
      },
    );

    it('returns 404 for unknown accounts', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      await suspend(admin, randomUUID()).expect(404);
    });

    it('rejects an invalid target identifier', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      await suspend(admin, 'invalid').expect(400);
    });
  });

  describe('Account suspension', () => {
    it('persists suspension and invalidates the target JWT', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      await request(app.getHttpServer())
        .get(authorizationEndpoint)
        .set('Authorization', authorization(target))
        .expect(200);

      const response = await suspend(admin, target.userId).expect(200);

      expect(response.body).toMatchObject({
        success: true,
        userId: target.userId,
        previousStatus: UserStatus.ACTIVE,
        status: UserStatus.SUSPENDED,
        changed: true,
        revokedSessions: 1,
      });

      expect((await readAccount(target.userId)).status).toBe(
        UserStatus.SUSPENDED,
      );

      expect(await readSession(target.sessionId)).toMatchObject({
        status: SessionStatus.REVOKED,
        revocationReason: SessionRevocationReason.ACCOUNT_SUSPENDED,
      });

      await request(app.getHttpServer())
        .get(authorizationEndpoint)
        .set('Authorization', authorization(target))
        .expect(401);
    });

    it('revokes multiple target sessions', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      const second = await sessions.createSession({
        userId: target.userId,
        clientId: randomUUID(),
        clientType: ClientType.WEB,
      });

      const secondToken = await tokens.issue({
        userId: target.userId,
        sessionId: second.session.id,
      });

      const response = await suspend(admin, target.userId).expect(200);

      expect(response.body.revokedSessions).toBe(2);

      expect((await readSession(target.sessionId)).status).toBe(
        SessionStatus.REVOKED,
      );

      expect((await readSession(second.session.id)).status).toBe(
        SessionStatus.REVOKED,
      );

      await request(app.getHttpServer())
        .get(authorizationEndpoint)
        .set('Authorization', `Bearer ${secondToken.accessToken}`)
        .expect(401);
    });

    it('preserves unrelated accounts and sessions', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      const unrelated = await createUser(RoleCode.STUDENT);

      await suspend(admin, target.userId).expect(200);

      for (const user of [admin, unrelated]) {
        expect((await readAccount(user.userId)).status).toBe(UserStatus.ACTIVE);

        expect((await readSession(user.sessionId)).status).toBe(
          SessionStatus.ACTIVE,
        );

        await request(app.getHttpServer())
          .get(authorizationEndpoint)
          .set('Authorization', authorization(user))
          .expect(200);
      }
    });

    it('persists the suspension audit event', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      await suspend(admin, target.userId).expect(200);

      const events = await readAudit(admin.userId, target.userId);

      expect(events).toHaveLength(1);

      expect(events[0]).toMatchObject({
        action: AccountLifecycleAction.ACCOUNT_SUSPENDED,
        actorUserId: admin.userId,
        actorSessionId: admin.sessionId,
        targetUserId: target.userId,
        previousStatus: UserStatus.ACTIVE,
        resultingStatus: UserStatus.SUSPENDED,
        reason,
        changed: true,
        revokedSessions: 1,
      });
    });

    it('supports idempotent suspension', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      await suspend(admin, target.userId).expect(200);

      const firstSession = await readSession(target.sessionId);

      const response = await suspend(admin, target.userId).expect(200);

      expect(response.body).toMatchObject({
        previousStatus: UserStatus.SUSPENDED,
        status: UserStatus.SUSPENDED,
        changed: false,
        revokedSessions: 0,
      });

      const secondSession = await readSession(target.sessionId);

      expect(secondSession.revokedAt).toEqual(firstSession.revokedAt);

      const events = await readAudit(admin.userId, target.userId);

      expect(events).toHaveLength(2);

      expect(events.filter((event) => event.changed)).toHaveLength(1);
    });

    it.each([
      {},
      { reason: '' },
      { reason: 'short' },
      { reason: ' '.repeat(20) },
      { reason: 'a'.repeat(501) },
      { reason: null },
      { reason: 12345 },
      { reason: ['invalid'] },
      {
        reason,
        status: UserStatus.ACTIVE,
      },
    ])('rejects invalid suspension body %j', async (body) => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      await request(app.getHttpServer())
        .post(`${baseUrl}/${target.userId}/suspend`)
        .set('Authorization', authorization(admin))
        .send(body)
        .expect(400);

      expect((await readAccount(target.userId)).status).toBe(UserStatus.ACTIVE);
    });
  });

  describe('Administrative deletion and restoration', () => {
    function deleteAccount(actor: AuthenticatedTestUser, targetUserId: string) {
      return request(app.getHttpServer())
        .delete(`${baseUrl}/${targetUserId}`)
        .set('Authorization', authorization(actor))
        .send({ reason });
    }

    function restoreAccount(
      actor: AuthenticatedTestUser,
      targetUserId: string,
    ) {
      return request(app.getHttpServer())
        .post(`${baseUrl}/${targetUserId}/restore`)
        .set('Authorization', authorization(actor))
        .send({ reason });
    }

    async function withoutPermission(
      roleCode: RoleCode,
      permissionCode: string,
      callback: () => Promise<void>,
    ): Promise<void> {
      assertEnvironment();

      const role = await prisma.role.findUniqueOrThrow({
        where: { code: roleCode },
      });

      const permission = await prisma.permission.findUniqueOrThrow({
        where: { code: permissionCode },
      });

      const mapping = {
        roleId: role.id,
        permissionId: permission.id,
      };

      const removed = await prisma.rolePermission.deleteMany({
        where: mapping,
      });

      try {
        await callback();
      } finally {
        if (removed.count > 0) {
          await prisma.rolePermission.createMany({
            data: [mapping],
            skipDuplicates: true,
          });
        }
      }
    }

    it('soft deletes an active account and revokes its session', async () => {
      const actor = await createUser(RoleCode.SUPER_ADMIN);
      const target = await createUser(RoleCode.STUDENT);

      const before = await readAccount(target.userId);

      const response = await deleteAccount(actor, target.userId).expect(200);

      expect(response.body).toMatchObject({
        success: true,
        userId: target.userId,
        status: UserStatus.DEACTIVATED,
        changed: true,
      });

      const account = await readAccount(target.userId);

      expect(account.deletedAt).not.toBeNull();
      expect(account.deletedByUserId).toBe(actor.userId);
      expect(account.deletionReason).toBe(reason);
      expect(account.statusBeforeDeletion).toBe(UserStatus.ACTIVE);
      expect(account.authVersion).toBe(before.authVersion + 1);
      expect(account.email).toBe(before.email);

      const session = await readSession(target.sessionId);

      expect(session.status).toBe(SessionStatus.REVOKED);
      expect(session.revokedAt).not.toBeNull();
      expect(session.revocationReason).toBe(
        SessionRevocationReason.ACCOUNT_DELETED,
      );
    });

    it('excludes deleted accounts from ordinary user queries', async () => {
      const actor = await createUser(RoleCode.SUPER_ADMIN);
      const target = await createUser(RoleCode.STUDENT);
      const account = await readAccount(target.userId);

      await deleteAccount(actor, target.userId).expect(200);

      const response = await request(app.getHttpServer())
        .get(baseUrl)
        .set('Authorization', authorization(actor))
        .query({ search: account.email, limit: 20, offset: 0 })
        .expect(200);

      expect(response.body.items).toEqual([]);
      expect(response.body.pagination.total).toBe(0);

      await request(app.getHttpServer())
        .get(`${baseUrl}/${target.userId}`)
        .set('Authorization', authorization(actor))
        .expect(404);
    });

    it('lists deleted users with deletion metadata', async () => {
      const actor = await createUser(RoleCode.SUPER_ADMIN);
      const target = await createUser(RoleCode.STUDENT);
      const account = await readAccount(target.userId);

      await deleteAccount(actor, target.userId).expect(200);

      const response = await request(app.getHttpServer())
        .get(`${baseUrl}/deleted`)
        .set('Authorization', authorization(actor))
        .query({ search: account.email, limit: 20, offset: 0 })
        .expect(200);

      expect(response.body.pagination.total).toBe(1);

      expect(response.body.items).toHaveLength(1);

      expect(response.body.items[0]).toMatchObject({
        id: target.userId,
        status: UserStatus.DEACTIVATED,
        deletedByUserId: actor.userId,
        deletionReason: reason,
        statusBeforeDeletion: UserStatus.ACTIVE,
      });

      expect(response.body.items[0].deletedAt).toBeTruthy();
      expect(response.body.items[0]).not.toHaveProperty('credential');
      expect(response.body.items[0]).not.toHaveProperty('passwordHash');
    });

    it('restores an eligible account without reviving its old session', async () => {
      const actor = await createUser(RoleCode.SUPER_ADMIN);
      const target = await createUser(RoleCode.STUDENT);

      await deleteAccount(actor, target.userId).expect(200);

      const deleted = await readAccount(target.userId);

      await restoreAccount(actor, target.userId).expect(200);

      const restored = await readAccount(target.userId);

      expect(restored.status).toBe(UserStatus.ACTIVE);
      expect(restored.deletedAt).toBeNull();
      expect(restored.deletedByUserId).toBeNull();
      expect(restored.deletionReason).toBeNull();
      expect(restored.statusBeforeDeletion).toBeNull();
      expect(restored.authVersion).toBe(deleted.authVersion + 1);

      expect((await readSession(target.sessionId)).status).toBe(
        SessionStatus.REVOKED,
      );

      await request(app.getHttpServer())
        .get(authorizationEndpoint)
        .set('Authorization', authorization(target))
        .expect(401);
    });

    async function createPasswordAccount() {
      const user = await createUser(RoleCode.STUDENT);

      const account = await readAccount(user.userId);

      if (!account.email) {
        throw new Error('Expected an email-enabled test account');
      }

      const password = 'Deletion-Test-Password-2026!';

      const passwordService = app.get(PasswordService);

      await prisma.credential.update({
        where: { userId: user.userId },
        data: {
          passwordHash: await passwordService.hash(password),
        },
      });

      const input = {
        email: account.email,
        password,
        clientId: randomUUID(),
        clientType: ClientType.WEB,
      };

      const login = app.get(LoginService);

      const result = await login.login(input);

      return { user, input, result };
    }

    it('rejects authentication while an account is deleted', async () => {
      const actor = await createUser(RoleCode.SUPER_ADMIN);
      const fixture = await createPasswordAccount();

      await deleteAccount(actor, fixture.user.userId).expect(200);

      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send(fixture.input)
        .expect(401);

      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({
          refreshToken: fixture.result.refreshToken,
        })
        .expect(401);
    });

    it('rejects old refresh tokens after restoration', async () => {
      const actor = await createUser(RoleCode.SUPER_ADMIN);
      const fixture = await createPasswordAccount();

      await deleteAccount(actor, fixture.user.userId).expect(200);
      await restoreAccount(actor, fixture.user.userId).expect(200);

      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({
          refreshToken: fixture.result.refreshToken,
        })
        .expect(401);
    });

    it('allows fresh authentication after eligible restoration', async () => {
      const actor = await createUser(RoleCode.SUPER_ADMIN);
      const fixture = await createPasswordAccount();

      await deleteAccount(actor, fixture.user.userId).expect(200);
      await restoreAccount(actor, fixture.user.userId).expect(200);

      const login = app.get(LoginService);

      const fresh = await login.login({
        ...fixture.input,
        clientId: randomUUID(),
      });

      expect(fresh.accessToken).toBeTruthy();
      expect(fresh.refreshToken).toBeTruthy();

      expect(fresh.refreshToken).not.toBe(fixture.result.refreshToken);

      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({
          refreshToken: fresh.refreshToken,
        })
        .expect(200);
    });

    it('preserves suspended status during restoration', async () => {
      const actor = await createUser(RoleCode.SUPER_ADMIN);
      const target = await createUser(RoleCode.STUDENT);

      await suspend(actor, target.userId).expect(200);
      await deleteAccount(actor, target.userId).expect(200);

      const response = await restoreAccount(actor, target.userId).expect(200);

      expect(response.body.status).toBe(UserStatus.SUSPENDED);

      expect((await readAccount(target.userId)).status).toBe(
        UserStatus.SUSPENDED,
      );
    });

    it('preserves pending verification during restoration', async () => {
      const actor = await createUser(RoleCode.SUPER_ADMIN);
      const target = await createUser(RoleCode.STUDENT);

      await prisma.user.update({
        where: { id: target.userId },
        data: {
          status: UserStatus.PENDING_VERIFICATION,
          emailVerifiedAt: null,
        },
      });

      await deleteAccount(actor, target.userId).expect(200);

      const response = await restoreAccount(actor, target.userId).expect(200);

      expect(response.body).toMatchObject({
        status: UserStatus.PENDING_VERIFICATION,
        verificationRequired: true,
      });

      expect((await readAccount(target.userId)).emailVerifiedAt).toBeNull();
    });

    it('preserves deletion metadata during repeated deletion', async () => {
      const actor = await createUser(RoleCode.SUPER_ADMIN);
      const target = await createUser(RoleCode.STUDENT);

      await deleteAccount(actor, target.userId).expect(200);

      const before = await readAccount(target.userId);

      const response = await deleteAccount(actor, target.userId).expect(200);

      const after = await readAccount(target.userId);

      expect(response.body.changed).toBe(false);
      expect(after.deletedAt).toEqual(before.deletedAt);
      expect(after.statusBeforeDeletion).toBe(before.statusBeforeDeletion);
      expect(after.authVersion).toBe(before.authVersion);
    });

    it('does not increment auth version on repeated restoration', async () => {
      const actor = await createUser(RoleCode.SUPER_ADMIN);
      const target = await createUser(RoleCode.STUDENT);

      await deleteAccount(actor, target.userId).expect(200);
      await restoreAccount(actor, target.userId).expect(200);

      const before = await readAccount(target.userId);

      const response = await restoreAccount(actor, target.userId).expect(200);

      expect(response.body.changed).toBe(false);

      expect((await readAccount(target.userId)).authVersion).toBe(
        before.authVersion,
      );
    });

    it('records deletion and restoration audit history', async () => {
      const actor = await createUser(RoleCode.SUPER_ADMIN);
      const target = await createUser(RoleCode.STUDENT);

      await deleteAccount(actor, target.userId).expect(200);
      await restoreAccount(actor, target.userId).expect(200);

      const events = await readAudit(actor.userId, target.userId);

      expect(events).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            action: AccountLifecycleAction.ACCOUNT_DELETED,
            previousStatus: UserStatus.ACTIVE,
            resultingStatus: UserStatus.DEACTIVATED,
            changed: true,
          }),
          expect.objectContaining({
            action: AccountLifecycleAction.ACCOUNT_RESTORED,
            previousStatus: UserStatus.DEACTIVATED,
            resultingStatus: UserStatus.ACTIVE,
            changed: true,
          }),
        ]),
      );
    });

    it('rejects administrative self-deletion', async () => {
      const actor = await createUser(RoleCode.SUPER_ADMIN);

      await deleteAccount(actor, actor.userId).expect(403);

      expect((await readAccount(actor.userId)).deletedAt).toBeNull();
    });

    it('protects Super Admin accounts from ordinary Admin deletion', async () => {
      const actor = await createUser(RoleCode.ADMIN);
      const target = await createUser(RoleCode.SUPER_ADMIN);

      const role = await prisma.role.findUniqueOrThrow({
        where: { code: RoleCode.ADMIN },
      });

      const permission = await prisma.permission.findUniqueOrThrow({
        where: { code: IDENTITY_PERMISSION.USER_DELETE },
      });

      const mapping = {
        roleId: role.id,
        permissionId: permission.id,
      };

      const added = await prisma.rolePermission.createMany({
        data: [mapping],
        skipDuplicates: true,
      });

      try {
        await deleteAccount(actor, target.userId).expect(403);

        expect((await readAccount(target.userId)).deletedAt).toBeNull();
      } finally {
        if (added.count > 0) {
          await prisma.rolePermission.deleteMany({
            where: mapping,
          });
        }
      }
    });

    it('requires independent deletion permission', async () => {
      const actor = await createUser(RoleCode.ADMIN);
      const target = await createUser(RoleCode.STUDENT);

      await withoutPermission(
        RoleCode.ADMIN,
        IDENTITY_PERMISSION.USER_DELETE,
        async () => {
          await deleteAccount(actor, target.userId).expect(403);
        },
      );

      expect((await readAccount(target.userId)).deletedAt).toBeNull();
    });

    it('requires independent restoration permission', async () => {
      const superAdmin = await createUser(RoleCode.SUPER_ADMIN);
      const actor = await createUser(RoleCode.ADMIN);
      const target = await createUser(RoleCode.STUDENT);

      await deleteAccount(superAdmin, target.userId).expect(200);

      await withoutPermission(
        RoleCode.ADMIN,
        IDENTITY_PERMISSION.USER_RESTORE,
        async () => {
          await restoreAccount(actor, target.userId).expect(403);
        },
      );

      expect((await readAccount(target.userId)).deletedAt).not.toBeNull();
    });

    it('requires independent deleted-user listing permission', async () => {
      const actor = await createUser(RoleCode.ADMIN);

      await withoutPermission(
        RoleCode.ADMIN,
        IDENTITY_PERMISSION.USER_DELETED_LIST,
        async () => {
          await request(app.getHttpServer())
            .get(baseUrl)
            .set('Authorization', authorization(actor))
            .expect(200);

          await request(app.getHttpServer())
            .get(`${baseUrl}/deleted`)
            .set('Authorization', authorization(actor))
            .expect(403);
        },
      );
    });

    it('preserves the email reservation of a deleted account', async () => {
      const actor = await createUser(RoleCode.SUPER_ADMIN);
      const target = await createUser(RoleCode.STUDENT);

      const account = await readAccount(target.userId);

      await deleteAccount(actor, target.userId).expect(200);

      await request(app.getHttpServer())
        .post(baseUrl)
        .set('Authorization', authorization(actor))
        .send({
          email: account.email,
          displayName: 'Duplicate account',
        })
        .expect(409);

      expect(
        await prisma.user.count({
          where: { email: account.email },
        }),
      ).toBe(1);
    });
  });

  describe('Concurrent login and account lifecycle', () => {
    const password = 'Lifecycle-regression-password-2026';

    async function createLoginTarget() {
      const passwords = app.get(PasswordService);

      const user = await prisma.user.create({
        data: {
          email: `lifecycle-${randomUUID()}@example.test`,
          displayName: 'Lifecycle Regression User',
          status: UserStatus.ACTIVE,
          emailVerifiedAt: new Date(),
          credential: {
            create: {
              passwordHash: await passwords.hash(password),
            },
          },
        },
      });

      createdUserIds.add(user.id);

      return user;
    }

    function loginInput(email: string) {
      return {
        email,
        password,
        clientId: randomUUID(),
        clientType: ClientType.WEB,
        deviceName: 'Lifecycle Regression Browser',
      };
    }

    function countSessions(userId: string) {
      return prisma.session.count({
        where: { userId },
      });
    }

    function createGate() {
      let resolve!: () => void;

      const promise = new Promise<void>((complete) => {
        resolve = complete;
      });

      return { promise, resolve };
    }

    it('increments authentication revision on suspension', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const target = await createLoginTarget();

      await suspend(admin, target.id).expect(200);

      const updated = await readAccount(target.id);

      expect(updated.status).toBe(UserStatus.SUSPENDED);
      expect(updated.authVersion).toBe(target.authVersion + 1);
    });

    it('increments authentication revision on reactivation', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const target = await createLoginTarget();

      await suspend(admin, target.id).expect(200);
      await reactivate(admin, target.id).expect(200);

      const updated = await readAccount(target.id);

      expect(updated.status).toBe(UserStatus.ACTIVE);
      expect(updated.authVersion).toBe(target.authVersion + 2);
    });

    it('does not increment revision for repeated suspension', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const target = await createLoginTarget();

      await suspend(admin, target.id).expect(200);

      const suspended = await readAccount(target.id);

      await suspend(admin, target.id).expect(200);

      const repeated = await readAccount(target.id);

      expect(repeated.authVersion).toBe(suspended.authVersion);
    });

    it('does not increment revision for repeated reactivation', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const target = await createLoginTarget();

      await suspend(admin, target.id).expect(200);
      await reactivate(admin, target.id).expect(200);

      const active = await readAccount(target.id);

      await reactivate(admin, target.id).expect(200);

      const repeated = await readAccount(target.id);

      expect(repeated.authVersion).toBe(active.authVersion);
    });

    it.each([{ reactivateAccount: false }, { reactivateAccount: true }])(
      'rejects an in-flight login after lifecycle change: %j',
      async ({ reactivateAccount }) => {
        const admin = await createUser(RoleCode.ADMIN);
        const target = await createLoginTarget();

        const login = app.get(LoginService);
        const credentials = app.get(CredentialVerificationService);

        const originalVerify = credentials.verify.bind(credentials);

        const verifiedGate = createGate();
        const resumeGate = createGate();

        const verifySpy = vi
          .spyOn(credentials, 'verify')
          .mockImplementationOnce(async (input) => {
            const verified = await originalVerify(input);

            verifiedGate.resolve();

            await resumeGate.promise;

            return verified;
          });

        const pendingLogin = login.login(loginInput(target.email!)).then(
          (value) => ({ success: true as const, value }),
          (error: unknown) => ({ success: false as const, error }),
        );

        let timer: ReturnType<typeof setTimeout> | undefined;

        try {
          await Promise.race([
            verifiedGate.promise,
            pendingLogin.then(() => {
              throw new Error('Login completed before verification gate');
            }),
            new Promise<never>((_, reject) => {
              timer = setTimeout(
                () => reject(new Error('Credential verification timed out')),
                5000,
              );
            }),
          ]);

          expect(await countSessions(target.id)).toBe(0);

          await suspend(admin, target.id).expect(200);

          if (reactivateAccount) {
            await reactivate(admin, target.id).expect(200);
          }

          const updated = await readAccount(target.id);

          expect(updated.status).toBe(
            reactivateAccount ? UserStatus.ACTIVE : UserStatus.SUSPENDED,
          );

          expect(updated.authVersion).toBe(
            target.authVersion + (reactivateAccount ? 2 : 1),
          );

          resumeGate.resolve();

          const result = await pendingLogin;

          expect(result.success).toBe(false);

          if (result.success) {
            throw new Error('Stale login unexpectedly succeeded');
          }

          expect(result.error).toMatchObject({
            status: 401,
          });

          expect(await countSessions(target.id)).toBe(0);
        } finally {
          clearTimeout(timer);
          resumeGate.resolve();

          await pendingLogin;

          verifySpy.mockRestore();
        }
      },
      30000,
    );

    it('allows fresh login after suspension and reactivation', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const target = await createLoginTarget();

      await suspend(admin, target.id).expect(200);
      await reactivate(admin, target.id).expect(200);

      const login = app.get(LoginService);

      const result = await login.login(loginInput(target.email!));

      expect(result.accessToken).toBeTruthy();
      expect(result.refreshToken).toBeTruthy();

      expect(await countSessions(target.id)).toBe(1);

      const session = await readSession(result.session.id);

      expect(session.status).toBe(SessionStatus.ACTIVE);

      await request(app.getHttpServer())
        .get(authorizationEndpoint)
        .set('Authorization', `Bearer ${result.accessToken}`)
        .expect(200);
    });

    it('keeps sessions issued before suspension permanently revoked', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const target = await createLoginTarget();

      const login = app.get(LoginService);

      const previous = await login.login(loginInput(target.email!));

      await suspend(admin, target.id).expect(200);
      await reactivate(admin, target.id).expect(200);

      const current = await login.login(loginInput(target.email!));

      expect(current.session.id).not.toBe(previous.session.id);

      expect((await readSession(previous.session.id)).status).toBe(
        SessionStatus.REVOKED,
      );

      expect((await readSession(current.session.id)).status).toBe(
        SessionStatus.ACTIVE,
      );

      await request(app.getHttpServer())
        .get(authorizationEndpoint)
        .set('Authorization', `Bearer ${previous.accessToken}`)
        .expect(401);

      await request(app.getHttpServer())
        .get(authorizationEndpoint)
        .set('Authorization', `Bearer ${current.accessToken}`)
        .expect(200);
    });
  });

  describe('Refresh token and account lifecycle security', () => {
    const password = 'Refresh-lifecycle-test-password-2026';

    const refreshUrl = '/api/v1/auth/refresh';

    async function createRefreshFixture() {
      const passwords = app.get(PasswordService);

      const user = await prisma.user.create({
        data: {
          email: `refresh-lifecycle-${randomUUID()}@example.test`,
          displayName: 'Refresh Lifecycle User',
          status: UserStatus.ACTIVE,
          emailVerifiedAt: new Date(),
          credential: {
            create: {
              passwordHash: await passwords.hash(password),
            },
          },
        },
      });

      createdUserIds.add(user.id);

      const input = {
        email: user.email!,
        password,
        clientId: randomUUID(),
        clientType: ClientType.WEB,
        deviceName: 'Refresh Lifecycle Browser',
      };

      const login = app.get(LoginService);

      const result = await login.login(input);

      return {
        user,
        input,
        result,
      };
    }

    function refresh(refreshToken: string) {
      return request(app.getHttpServer())
        .post(refreshUrl)
        .send({ refreshToken });
    }

    function verifyAccessToken(accessToken: string) {
      return request(app.getHttpServer())
        .get(authorizationEndpoint)
        .set('Authorization', `Bearer ${accessToken}`);
    }

    function countActiveSessions(userId: string) {
      return prisma.session.count({
        where: {
          userId,
          status: SessionStatus.ACTIVE,
        },
      });
    }

    it('rejects refresh tokens while the account is suspended', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const fixture = await createRefreshFixture();

      await suspend(admin, fixture.user.id).expect(200);

      await refresh(fixture.result.refreshToken).expect(401);

      expect(await countActiveSessions(fixture.user.id)).toBe(0);

      expect((await readSession(fixture.result.session.id)).status).toBe(
        SessionStatus.REVOKED,
      );
    });

    it('rejects old refresh tokens after account reactivation', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const fixture = await createRefreshFixture();

      await suspend(admin, fixture.user.id).expect(200);
      await reactivate(admin, fixture.user.id).expect(200);

      expect((await readAccount(fixture.user.id)).status).toBe(
        UserStatus.ACTIVE,
      );

      await refresh(fixture.result.refreshToken).expect(401);

      await verifyAccessToken(fixture.result.accessToken).expect(401);

      expect(await countActiveSessions(fixture.user.id)).toBe(0);
    });

    it('invalidates rotated refresh tokens after suspension', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const fixture = await createRefreshFixture();

      const rotated = await refresh(fixture.result.refreshToken).expect(200);

      const rotatedToken = rotated.body.refreshToken as string;

      expect(rotatedToken).toBeTruthy();

      expect(rotatedToken).not.toBe(fixture.result.refreshToken);

      await suspend(admin, fixture.user.id).expect(200);

      await refresh(rotatedToken).expect(401);

      expect(await countActiveSessions(fixture.user.id)).toBe(0);
    });

    it('does not restore rotated tokens after reactivation', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const fixture = await createRefreshFixture();

      const rotated = await refresh(fixture.result.refreshToken).expect(200);

      const rotatedToken = rotated.body.refreshToken as string;

      await suspend(admin, fixture.user.id).expect(200);
      await reactivate(admin, fixture.user.id).expect(200);

      await refresh(rotatedToken).expect(401);

      await refresh(fixture.result.refreshToken).expect(401);

      expect(await countActiveSessions(fixture.user.id)).toBe(0);
    });

    it('allows fresh login and refresh after reactivation', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const fixture = await createRefreshFixture();

      await suspend(admin, fixture.user.id).expect(200);
      await reactivate(admin, fixture.user.id).expect(200);

      const login = app.get(LoginService);

      const fresh = await login.login(fixture.input);

      expect(fresh.session.id).not.toBe(fixture.result.session.id);

      const rotated = await refresh(fresh.refreshToken).expect(200);

      expect(rotated.body.refreshToken).toBeTruthy();

      await verifyAccessToken(rotated.body.accessToken as string).expect(200);

      expect(await countActiveSessions(fixture.user.id)).toBe(1);
    });

    it('does not revoke a fresh session when an old token is replayed', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const fixture = await createRefreshFixture();

      await suspend(admin, fixture.user.id).expect(200);
      await reactivate(admin, fixture.user.id).expect(200);

      const login = app.get(LoginService);

      const fresh = await login.login(fixture.input);

      await refresh(fixture.result.refreshToken).expect(401);

      expect((await readSession(fresh.session.id)).status).toBe(
        SessionStatus.ACTIVE,
      );

      await refresh(fresh.refreshToken).expect(200);

      expect(await countActiveSessions(fixture.user.id)).toBe(1);
    });

    it('leaves no active session after concurrent refresh and suspension', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const fixture = await createRefreshFixture();

      const [refreshResult, suspensionResult] = await Promise.all([
        refresh(fixture.result.refreshToken),
        suspend(admin, fixture.user.id),
      ]);

      expect(suspensionResult.status).toBe(200);

      expect([200, 401]).toContain(refreshResult.status);

      expect((await readAccount(fixture.user.id)).status).toBe(
        UserStatus.SUSPENDED,
      );

      expect(await countActiveSessions(fixture.user.id)).toBe(0);

      await refresh(fixture.result.refreshToken).expect(401);

      await verifyAccessToken(fixture.result.accessToken).expect(401);

      if (refreshResult.status === 200) {
        await refresh(refreshResult.body.refreshToken as string).expect(401);

        await verifyAccessToken(
          refreshResult.body.accessToken as string,
        ).expect(401);
      }

      await reactivate(admin, fixture.user.id).expect(200);

      await refresh(fixture.result.refreshToken).expect(401);

      if (refreshResult.status === 200) {
        await refresh(refreshResult.body.refreshToken as string).expect(401);
      }

      expect(await countActiveSessions(fixture.user.id)).toBe(0);
    }, 30000);
  });

  describe('Account reactivation', () => {
    it('reactivates without restoring old sessions', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      await suspend(admin, target.userId).expect(200);

      const response = await reactivate(admin, target.userId).expect(200);

      expect(response.body).toMatchObject({
        success: true,
        userId: target.userId,
        previousStatus: UserStatus.SUSPENDED,
        status: UserStatus.ACTIVE,
        changed: true,
        revokedSessions: 0,
      });

      expect((await readAccount(target.userId)).status).toBe(UserStatus.ACTIVE);

      expect((await readSession(target.sessionId)).status).toBe(
        SessionStatus.REVOKED,
      );

      await request(app.getHttpServer())
        .get(authorizationEndpoint)
        .set('Authorization', authorization(target))
        .expect(401);
    });

    it('allows a newly created session after reactivation', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      await suspend(admin, target.userId).expect(200);

      await reactivate(admin, target.userId).expect(200);

      const { session } = await sessions.createSession({
        userId: target.userId,
        clientId: randomUUID(),
        clientType: ClientType.WEB,
      });

      const token = await tokens.issue({
        userId: target.userId,
        sessionId: session.id,
      });

      await request(app.getHttpServer())
        .get(authorizationEndpoint)
        .set('Authorization', `Bearer ${token.accessToken}`)
        .expect(200);

      await request(app.getHttpServer())
        .get(authorizationEndpoint)
        .set('Authorization', authorization(target))
        .expect(401);
    });

    it('records the reactivation audit event', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      await suspend(admin, target.userId).expect(200);

      await reactivate(admin, target.userId).expect(200);

      const events = await readAudit(admin.userId, target.userId);

      expect(events).toHaveLength(2);

      expect(
        events.find(
          (event) =>
            event.action === AccountLifecycleAction.ACCOUNT_REACTIVATED,
        ),
      ).toMatchObject({
        previousStatus: UserStatus.SUSPENDED,
        resultingStatus: UserStatus.ACTIVE,
        changed: true,
        revokedSessions: 0,
      });
    });

    it('supports repeated reactivation', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      await suspend(admin, target.userId).expect(200);

      await reactivate(admin, target.userId).expect(200);

      const response = await reactivate(admin, target.userId).expect(200);

      expect(response.body).toMatchObject({
        previousStatus: UserStatus.ACTIVE,
        status: UserStatus.ACTIVE,
        changed: false,
        revokedSessions: 0,
      });
    });

    it('rejects ADMIN reactivation of privileged accounts', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const superAdmin = await createUser(RoleCode.SUPER_ADMIN);

      const target = await createUser(RoleCode.ADMIN);

      await suspend(superAdmin, target.userId).expect(200);

      await reactivate(admin, target.userId).expect(403);

      expect((await readAccount(target.userId)).status).toBe(
        UserStatus.SUSPENDED,
      );
    });
  });

  describe('Transaction rollback', () => {
    it('rolls back suspension when audit writing fails', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      const spy = vi
        .spyOn(audit, 'recordSuspension')
        .mockRejectedValueOnce(new Error('Forced audit failure'));

      try {
        await suspend(admin, target.userId).expect(503);

        expect((await readAccount(target.userId)).status).toBe(
          UserStatus.ACTIVE,
        );

        expect((await readSession(target.sessionId)).status).toBe(
          SessionStatus.ACTIVE,
        );

        expect(await readAudit(admin.userId, target.userId)).toHaveLength(0);

        await request(app.getHttpServer())
          .get(authorizationEndpoint)
          .set('Authorization', authorization(target))
          .expect(200);
      } finally {
        spy.mockRestore();
      }

      await suspend(admin, target.userId).expect(200);
    });

    it('rolls back after successful audit insertion', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      const original = audit.recordSuspension.bind(audit);

      vi.spyOn(audit, 'recordSuspension').mockImplementationOnce(
        async (...args) => {
          await original(...args);

          throw new Error('Forced post-insert failure');
        },
      );

      await suspend(admin, target.userId).expect(503);

      expect((await readAccount(target.userId)).status).toBe(UserStatus.ACTIVE);

      expect((await readSession(target.sessionId)).status).toBe(
        SessionStatus.ACTIVE,
      );

      expect(await readAudit(admin.userId, target.userId)).toHaveLength(0);
    });

    it('rolls back reactivation when audit writing fails', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      await suspend(admin, target.userId).expect(200);

      vi.spyOn(audit, 'recordReactivation').mockRejectedValueOnce(
        new Error('Forced reactivation audit failure'),
      );

      await reactivate(admin, target.userId).expect(503);

      expect((await readAccount(target.userId)).status).toBe(
        UserStatus.SUSPENDED,
      );

      expect((await readSession(target.sessionId)).status).toBe(
        SessionStatus.REVOKED,
      );

      const events = await readAudit(admin.userId, target.userId);

      expect(events).toHaveLength(1);

      expect(events[0]?.action).toBe(AccountLifecycleAction.ACCOUNT_SUSPENDED);
    });
  });

  describe('Concurrent administrative operations', () => {
    it('serializes duplicate suspension requests', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      const results = await Promise.all([
        suspend(admin, target.userId),
        suspend(admin, target.userId),
      ]);

      expect(results.map((item) => item.status)).toEqual([200, 200]);

      expect(results.filter((item) => item.body.changed === true)).toHaveLength(
        1,
      );

      expect(
        results.reduce((sum, item) => sum + item.body.revokedSessions, 0),
      ).toBe(1);

      expect((await readAccount(target.userId)).status).toBe(
        UserStatus.SUSPENDED,
      );

      expect(await readAudit(admin.userId, target.userId)).toHaveLength(2);
    });

    it('serializes duplicate reactivation requests', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      await suspend(admin, target.userId).expect(200);

      const results = await Promise.all([
        reactivate(admin, target.userId),
        reactivate(admin, target.userId),
      ]);

      expect(results.map((item) => item.status)).toEqual([200, 200]);

      expect(results.filter((item) => item.body.changed === true)).toHaveLength(
        1,
      );

      expect((await readAccount(target.userId)).status).toBe(UserStatus.ACTIVE);

      expect((await readSession(target.sessionId)).status).toBe(
        SessionStatus.REVOKED,
      );
    });

    it('preserves one active actor during competing privileged suspensions', async () => {
      const first = await createUser(RoleCode.SUPER_ADMIN);

      const second = await createUser(RoleCode.SUPER_ADMIN);

      const results = await Promise.all([
        suspend(first, second.userId),
        suspend(second, first.userId),
      ]);

      expect(results.map((item) => item.status).sort()).toEqual([200, 401]);

      const accounts = await Promise.all([
        readAccount(first.userId),
        readAccount(second.userId),
      ]);

      expect(
        accounts.filter((account) => account.status === UserStatus.ACTIVE),
      ).toHaveLength(1);

      expect(
        accounts.filter((account) => account.status === UserStatus.SUSPENDED),
      ).toHaveLength(1);
    });
  });

  describe('Immediate permission revocation', () => {
    it('rejects existing JWT after USER_SUSPEND permission removal', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      const role = await prisma.role.findUniqueOrThrow({
        where: { code: RoleCode.ADMIN },
      });

      const permission = await prisma.permission.findUniqueOrThrow({
        where: {
          code: IDENTITY_PERMISSION.USER_SUSPEND,
        },
      });

      const key = {
        roleId: role.id,
        permissionId: permission.id,
      };

      await prisma.rolePermission.delete({
        where: {
          roleId_permissionId: key,
        },
      });

      try {
        await suspend(admin, target.userId).expect(403);

        expect((await readAccount(target.userId)).status).toBe(
          UserStatus.ACTIVE,
        );
      } finally {
        await prisma.rolePermission.upsert({
          where: {
            roleId_permissionId: key,
          },
          create: key,
          update: {},
        });
      }
    });
  });

  describe('Independent administrative activity permissions', () => {
    async function withoutAdminPermission(
      code: string,
      callback: () => Promise<void>,
    ): Promise<void> {
      assertEnvironment();

      const role = await prisma.role.findUniqueOrThrow({
        where: { code: RoleCode.ADMIN },
        select: { id: true },
      });

      const permission = await prisma.permission.findUniqueOrThrow({
        where: { code },
        select: { id: true },
      });

      const mapping = {
        roleId: role.id,
        permissionId: permission.id,
      };

      const removed = await prisma.rolePermission.deleteMany({
        where: mapping,
      });

      try {
        expect(removed.count).toBe(1);

        await callback();
      } finally {
        if (removed.count === 1) {
          await prisma.rolePermission.createMany({
            data: [mapping],
            skipDuplicates: true,
          });
        }
      }
    }

    it('returns account details without exposing restricted activity', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const student = await createUser(RoleCode.STUDENT);

      await withoutAdminPermission(
        IDENTITY_PERMISSION.SESSION_READ,
        async () => {
          const response = await request(app.getHttpServer())
            .get(`${baseUrl}/${student.userId}`)
            .set('Authorization', authorization(admin))
            .expect(200);

          expect(response.body).toMatchObject({
            id: student.userId,
            sessions: null,
            devices: null,
          });

          expect(response.body).not.toHaveProperty('credential');
          expect(response.body).not.toHaveProperty('passwordHash');
        },
      );
    });

    it('returns activity summaries when both permissions exist', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const student = await createUser(RoleCode.STUDENT);

      const response = await request(app.getHttpServer())
        .get(`${baseUrl}/${student.userId}`)
        .set('Authorization', authorization(admin))
        .expect(200);

      expect(response.body.sessions).not.toBeNull();
      expect(response.body.devices).not.toBeNull();

      expect(response.body.sessions).toMatchObject({
        active: 1,
      });
    });

    it('does not allow session reading through session revoke permission', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const student = await createUser(RoleCode.STUDENT);

      await withoutAdminPermission(
        IDENTITY_PERMISSION.SESSION_READ,
        async () => {
          await request(app.getHttpServer())
            .get(`${baseUrl}/${student.userId}/sessions`)
            .set('Authorization', authorization(admin))
            .expect(403);
        },
      );
    });

    it('does not allow session permission to replace user read permission', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const student = await createUser(RoleCode.STUDENT);

      await withoutAdminPermission(IDENTITY_PERMISSION.USER_READ, async () => {
        await request(app.getHttpServer())
          .get(`${baseUrl}/${student.userId}`)
          .set('Authorization', authorization(admin))
          .expect(403);
      });
    });

    it('observes permission removal using the same access token', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const student = await createUser(RoleCode.STUDENT);

      const endpoint = `${baseUrl}/${student.userId}`;

      const before = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authorization(admin))
        .expect(200);

      expect(before.body.sessions).not.toBeNull();

      await withoutAdminPermission(
        IDENTITY_PERMISSION.SESSION_READ,
        async () => {
          const restricted = await request(app.getHttpServer())
            .get(endpoint)
            .set('Authorization', authorization(admin))
            .expect(200);

          expect(restricted.body.sessions).toBeNull();
          expect(restricted.body.devices).toBeNull();
        },
      );

      const restored = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', authorization(admin))
        .expect(200);

      expect(restored.body.sessions).not.toBeNull();
    });

    it('allows an administrator to view an ordinary parent', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const parent = await createUser(RoleCode.PARENT);

      const response = await request(app.getHttpServer())
        .get(`${baseUrl}/${parent.userId}`)
        .set('Authorization', authorization(admin))
        .expect(200);

      expect(response.body.id).toBe(parent.userId);
    });
  });

  describe('Administrative user details', () => {
    it('returns suspended account details', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      await suspend(admin, target.userId).expect(200);

      const response = await request(app.getHttpServer())
        .get(`${baseUrl}/${target.userId}`)
        .set('Authorization', authorization(admin))
        .expect('Cache-Control', 'no-store')
        .expect(200);

      expect(response.body).toMatchObject({
        id: target.userId,
        status: UserStatus.SUSPENDED,
        sessions: {
          active: 0,
          revoked: 1,
        },
      });

      expect(response.body).not.toHaveProperty('credential');
      expect(response.body).not.toHaveProperty('passwordHash');
    });

    it('hides privileged accounts from ADMIN', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.SUPER_ADMIN);

      await request(app.getHttpServer())
        .get(`${baseUrl}/${target.userId}`)
        .set('Authorization', authorization(admin))
        .expect(404);
    });

    it('filters user listing by suspended status', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      const account = await readAccount(target.userId);

      await suspend(admin, target.userId).expect(200);

      const response = await request(app.getHttpServer())
        .get(baseUrl)
        .query({
          search: account.email!,
          status: UserStatus.SUSPENDED,
        })
        .set('Authorization', authorization(admin))
        .expect(200);

      expect(response.body.items).toHaveLength(1);

      expect(response.body.items[0]).toMatchObject({
        id: target.userId,
        status: UserStatus.SUSPENDED,
      });
    });
  });

  describe('Lifecycle audit API', () => {
    it('rejects unauthenticated access', async () => {
      await request(app.getHttpServer()).get(auditEndpoint).expect(401);
    });

    it('rejects ADMIN audit access', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      await request(app.getHttpServer())
        .get(auditEndpoint)
        .set('Authorization', authorization(admin))
        .expect(403);
    });

    it('returns persisted lifecycle events for SUPER_ADMIN', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const superAdmin = await createUser(RoleCode.SUPER_ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      await suspend(admin, target.userId).expect(200);

      await reactivate(admin, target.userId).expect(200);

      const response = await request(app.getHttpServer())
        .get(auditEndpoint)
        .query({
          targetUserId: target.userId,
          action: AccountLifecycleAction.ACCOUNT_SUSPENDED,
        })
        .set('Authorization', authorization(superAdmin))
        .expect('Cache-Control', 'no-store')
        .expect(200);

      expect(response.body.items).toHaveLength(1);

      expect(response.body.items[0]).toMatchObject({
        actorUserId: admin.userId,
        actorSessionId: admin.sessionId,
        targetUserId: target.userId,
        action: AccountLifecycleAction.ACCOUNT_SUSPENDED,
        changed: true,
        reason,
      });
    });

    it('supports offset pagination', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const superAdmin = await createUser(RoleCode.SUPER_ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      await suspend(admin, target.userId).expect(200);

      await reactivate(admin, target.userId).expect(200);

      const first = await request(app.getHttpServer())
        .get(auditEndpoint)
        .query({
          targetUserId: target.userId,
          limit: 1,
          offset: 0,
        })
        .set('Authorization', authorization(superAdmin))
        .expect(200);

      const second = await request(app.getHttpServer())
        .get(auditEndpoint)
        .query({
          targetUserId: target.userId,
          limit: 1,
          offset: 1,
        })
        .set('Authorization', authorization(superAdmin))
        .expect(200);

      expect(first.body.items).toHaveLength(1);

      expect(first.body.pagination.hasMore).toBe(true);

      expect(second.body.items).toHaveLength(1);

      expect(second.body.pagination.hasMore).toBe(false);

      expect(first.body.items[0].id).not.toBe(second.body.items[0].id);
    });

    it.each([
      { limit: 0 },
      { limit: 101 },
      { offset: -1 },
      { offset: 10001 },
      { action: 'INVALID' },
      { targetUserId: 'invalid' },
      { actorUserId: 'invalid' },
      { targetSessionId: 'invalid' },
      { from: 'invalid' },
      { unexpected: 'value' },
    ])('rejects invalid audit query %j', async (query) => {
      const superAdmin = await createUser(RoleCode.SUPER_ADMIN);

      await request(app.getHttpServer())
        .get(auditEndpoint)
        .query(query)
        .set('Authorization', authorization(superAdmin))
        .expect(400);
    });
  });

  describe('Real Redis rate limiting', () => {
    it('enforces the suspension mutation quota', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      for (let index = 0; index < 5; index++) {
        await suspend(admin, target.userId).expect(200);
      }

      const response = await suspend(admin, target.userId).expect(429);

      expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);

      expect(response.headers['x-ratelimit-remaining']).toBe('0');

      expect(await readAudit(admin.userId, target.userId)).toHaveLength(5);
    });
  });
});
