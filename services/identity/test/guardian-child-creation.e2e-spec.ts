import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import request from 'supertest';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';
import { configureApplication } from '../src/config/app.configuration.js';

import {
  GuardianChildRelationshipStatus,
  RoleCode,
  SessionStatus,
  SessionRevocationReason,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { AccessTokenService } from '../src/modules/token/services/access-token.service.js';

import { IDENTITY_PERMISSION } from '../src/modules/authorization/constants/permission.constants.js';

import { seedAuthorization } from '../prisma/seed/authorization.seed.js';

import {
  createAuthenticatedTestUser,
  type AuthenticatedTestUser,
} from './helpers/admin-auth-test-fixture.js';

import { assertUserAdministrationTestEnvironment } from './helpers/user-administration-permission-test-fixture.js';

describe('Guardian child creation E2E', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sessions: SessionService;
  let tokens: AccessTokenService;

  let permissionMapping: { roleId: string; permissionId: string } | undefined;

  let originalPermissionGranted = false;

  const guardianIds = new Set<string>();

  const endpoint = '/api/v1/guardian/children';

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

  async function createActor(
    ...roles: RoleCode[]
  ): Promise<AuthenticatedTestUser> {
    const actor = await createAuthenticatedTestUser(
      prisma,
      sessions,
      tokens,
      roles,
    );

    guardianIds.add(actor.userId);

    return actor;
  }

  function createChild(
    actor: AuthenticatedTestUser,
    body: Record<string, unknown> = {
      displayName: 'Test Child',
    },
  ) {
    return request(app.getHttpServer())
      .post(endpoint)
      .set('Authorization', `Bearer ${actor.accessToken}`)
      .send(body);
  }

  async function countChildren(guardianUserId: string): Promise<number> {
    return prisma.guardianChildRelationship.count({
      where: { guardianUserId },
    });
  }

  async function grantCreatePermission(): Promise<void> {
    if (!permissionMapping) {
      throw new Error('Permission mapping not initialized');
    }

    await prisma.rolePermission.createMany({
      data: [permissionMapping],
      skipDuplicates: true,
    });
  }

  async function removeCreatePermission(): Promise<void> {
    if (!permissionMapping) {
      throw new Error('Permission mapping not initialized');
    }

    await prisma.rolePermission.deleteMany({
      where: permissionMapping,
    });
  }

  async function cleanupUsers(): Promise<void> {
    const ids = [...guardianIds];

    if (!prisma || ids.length === 0) {
      return;
    }

    await prisma.$transaction(async (tx) => {
      const relationships = await tx.guardianChildRelationship.findMany({
        where: {
          guardianUserId: { in: ids },
        },
        select: {
          childUserId: true,
        },
      });

      const childIds = [
        ...new Set(
          relationships.map((relationship) => relationship.childUserId),
        ),
      ];

      const allIds = [...new Set([...ids, ...childIds])];

      await tx.guardianChildRelationship.deleteMany({
        where: {
          guardianUserId: { in: ids },
        },
      });

      await tx.childProfile.deleteMany({
        where: {
          userId: { in: childIds },
        },
      });

      await tx.accountLifecycleAuditEvent.deleteMany({
        where: {
          OR: [
            { actorUserId: { in: allIds } },
            { targetUserId: { in: allIds } },
          ],
        },
      });

      await tx.securityAuditEvent.deleteMany({
        where: {
          OR: [
            { actorUserId: { in: allIds } },
            { targetUserId: { in: allIds } },
          ],
        },
      });

      await tx.user.deleteMany({
        where: {
          id: { in: allIds },
        },
      });
    });

    guardianIds.clear();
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

    await seedAuthorization(prisma);

    const role = await prisma.role.findUniqueOrThrow({
      where: {
        code: RoleCode.PARENT,
      },
    });

    const permission = await prisma.permission.findUniqueOrThrow({
      where: {
        code: IDENTITY_PERMISSION.GUARDIAN_CHILDREN_CREATE,
      },
    });

    permissionMapping = {
      roleId: role.id,
      permissionId: permission.id,
    };

    originalPermissionGranted =
      (await prisma.rolePermission.count({
        where: permissionMapping,
      })) > 0;

    await grantCreatePermission();
  });

  afterEach(async () => {
    try {
      await cleanupUsers();
    } finally {
      if (permissionMapping) {
        await grantCreatePermission();
      }
    }
  });

  afterAll(async () => {
    try {
      await cleanupUsers();
    } finally {
      try {
        if (permissionMapping) {
          if (originalPermissionGranted) {
            await grantCreatePermission();
          } else {
            await removeCreatePermission();
          }
        }
      } finally {
        await app?.close();
      }
    }
  });

  describe('Authentication and authorization', () => {
    it('rejects unauthenticated requests', async () => {
      await request(app.getHttpServer())
        .post(endpoint)
        .send({ displayName: 'Test Child' })
        .expect(401);
    });

    it('rejects invalid access tokens', async () => {
      await request(app.getHttpServer())
        .post(endpoint)
        .set('Authorization', 'Bearer invalid-token')
        .send({ displayName: 'Test Child' })
        .expect(401);
    });

    it('rejects a Parent without create permission', async () => {
      const parent = await createActor(RoleCode.PARENT);

      await removeCreatePermission();

      try {
        await createChild(parent).expect(403);

        expect(await countChildren(parent.userId)).toBe(0);
      } finally {
        await grantCreatePermission();
      }
    });

    it.each([RoleCode.STUDENT, RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
      'rejects %s without the Parent role',
      async (role) => {
        const actor = await createActor(role);

        await createChild(actor).expect(403);

        expect(await countChildren(actor.userId)).toBe(0);
      },
    );

    it('rejects a revoked guardian session', async () => {
      const parent = await createActor(RoleCode.PARENT);

      await prisma.session.update({
        where: {
          id: parent.sessionId,
        },
        data: {
          status: SessionStatus.REVOKED,
          revokedAt: new Date(),
          revocationReason: SessionRevocationReason.ACCOUNT_SUSPENDED,
        },
      });

      await createChild(parent).expect(401);

      expect(await countChildren(parent.userId)).toBe(0);
    });
  });

  describe('Child creation', () => {
    it('creates a pending child profile for the authenticated Parent', async () => {
      const parent = await createActor(RoleCode.PARENT);

      const response = await createChild(parent, {
        displayName: '  Test Child  ',
      }).expect(201);

      expect(response.headers['cache-control']).toContain('no-store');

      expect(response.body).toEqual({
        userId: expect.any(String),
        displayName: 'Test Child',
        status: UserStatus.PENDING_VERIFICATION,
        relationshipId: expect.any(String),
        relationshipStatus: GuardianChildRelationshipStatus.ACTIVE,
        createdAt: expect.any(String),
      });

      const child = await prisma.user.findUniqueOrThrow({
        where: {
          id: response.body.userId,
        },
        include: {
          credential: true,
          roles: true,
          childProfile: true,
        },
      });

      expect(child.email).toBeNull();
      expect(child.emailVerifiedAt).toBeNull();
      expect(child.credential).toBeNull();
      expect(child.roles).toHaveLength(0);
      expect(child.deletedAt).toBeNull();
      expect(child.childProfile).not.toBeNull();

      const relationship =
        await prisma.guardianChildRelationship.findUniqueOrThrow({
          where: {
            id: response.body.relationshipId,
          },
        });

      expect(relationship.guardianUserId).toBe(parent.userId);

      expect(relationship.childUserId).toBe(child.id);
      expect(relationship.endedAt).toBeNull();

      expect(
        await prisma.session.count({
          where: {
            userId: child.id,
          },
        }),
      ).toBe(0);
    });

    it('supports multiple children under one Parent', async () => {
      const parent = await createActor(RoleCode.PARENT);

      const first = await createChild(parent, {
        displayName: 'First Child',
      }).expect(201);

      const second = await createChild(parent, {
        displayName: 'Second Child',
      }).expect(201);

      expect(first.body.userId).not.toBe(second.body.userId);

      expect(await countChildren(parent.userId)).toBe(2);
    });

    it('isolates children belonging to different Parents', async () => {
      const firstParent = await createActor(RoleCode.PARENT);
      const secondParent = await createActor(RoleCode.PARENT);

      const first = await createChild(firstParent).expect(201);
      const second = await createChild(secondParent).expect(201);

      expect(first.body.userId).not.toBe(second.body.userId);

      const firstRelationships =
        await prisma.guardianChildRelationship.findMany({
          where: {
            guardianUserId: firstParent.userId,
          },
        });

      expect(firstRelationships).toHaveLength(1);

      expect(firstRelationships[0]?.childUserId).toBe(first.body.userId);

      expect(await countChildren(secondParent.userId)).toBe(1);
    });

    it('normalizes Unicode display names', async () => {
      const parent = await createActor(RoleCode.PARENT);

      const response = await createChild(parent, {
        displayName: '  Cafe\u0301  ',
      }).expect(201);

      expect(response.body.displayName).toBe('Café');
    });

    it('accepts Hindi display names', async () => {
      const parent = await createActor(RoleCode.PARENT);

      const response = await createChild(parent, {
        displayName: 'आरव कुमार',
      }).expect(201);

      expect(response.body.displayName).toBe('आरव कुमार');
    });
  });

  describe('Input validation and mass assignment protection', () => {
    it.each([
      {},
      { displayName: null },
      { displayName: 123 },
      { displayName: [] },
      { displayName: {} },
      { displayName: '' },
      { displayName: '   ' },
      { displayName: 'A' },
      { displayName: 'A'.repeat(151) },
      { displayName: 'Child\nName' },
      { displayName: 'Child\u0000Name' },
    ])('rejects invalid input: %j', async (body) => {
      const parent = await createActor(RoleCode.PARENT);

      await createChild(parent, body).expect(400);

      expect(await countChildren(parent.userId)).toBe(0);
    });

    it.each([
      ['guardianUserId', randomUUID()],
      ['childUserId', randomUUID()],
      ['userId', randomUUID()],
      ['role', RoleCode.SUPER_ADMIN],
      ['roles', [RoleCode.SUPER_ADMIN]],
      ['status', UserStatus.ACTIVE],
      ['email', 'child@example.test'],
      ['password', 'UnapprovedPassword123!'],
      ['emailVerifiedAt', new Date().toISOString()],
      ['consentGranted', true],
      ['deletedAt', null],
    ])('rejects client-controlled field %s', async (field, value) => {
      const parent = await createActor(RoleCode.PARENT);

      await createChild(parent, {
        displayName: 'Test Child',
        [field]: value,
      }).expect(400);

      expect(await countChildren(parent.userId)).toBe(0);
    });
  });

  describe('Rate limiting', () => {
    it('rejects the sixth creation request within the rate limit window', async () => {
      const parent = await createActor(RoleCode.PARENT);

      for (let index = 0; index < 5; index += 1) {
        await createChild(parent, {
          displayName: `Test Child ${index + 1}`,
        }).expect(201);
      }

      const response = await createChild(parent, {
        displayName: 'Sixth Child',
      }).expect(429);

      expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);

      expect(await countChildren(parent.userId)).toBe(5);
    });
  });
});
