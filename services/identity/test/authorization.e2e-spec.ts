import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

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

import {
  ClientType,
  RoleCode,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { SessionRevocationService } from '../src/modules/session/services/session-revocation.service.js';

import { AccessTokenService } from '../src/modules/token/services/access-token.service.js';

import { AuthorizationService } from '../src/modules/authorization/services/authorization.service.js';

import { IDENTITY_PERMISSION } from '../src/modules/authorization/constants/permission.constants.js';

import { seedAuthorization } from '../prisma/seed/authorization.seed.js';

const AUTHORIZATION_URL = '/api/v1/users/me/authorization';

const ROLES_URL = '/api/v1/admin/roles';

const PERMISSIONS_URL = '/api/v1/admin/permissions';

describe('Authorization HTTP E2E', () => {
  let app: INestApplication;

  let prisma: PrismaService;

  let sessions: SessionService;

  let revocation: SessionRevocationService;

  let accessTokens: AccessTokenService;

  let authorization: AuthorizationService;

  const createdUserIds: string[] = [];

  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');

    if (
      process.env.NODE_ENV !== 'test' ||
      !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
      databaseUrl.pathname !== '/identity_test_db' ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error(
        'Authorization E2E requires an isolated test environment',
      );
    }

    const { AppModule } = await import('../src/app.module.js');

    const { configureApplication } =
      await import('../src/config/app.configuration.js');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();

    configureApplication(app);

    await app.init();

    prisma = app.get(PrismaService);

    sessions = app.get(SessionService);

    revocation = app.get(SessionRevocationService);

    accessTokens = app.get(AccessTokenService);

    authorization = app.get(AuthorizationService);

    await seedAuthorization(prisma);
  });

  afterEach(async () => {
    vi.restoreAllMocks();

    if (prisma && createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: {
          id: {
            in: createdUserIds,
          },
        },
      });

      createdUserIds.length = 0;
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  async function assignRole(userId: string, code: RoleCode) {
    const role = await prisma.role.findUniqueOrThrow({
      where: {
        code,
      },
    });

    await prisma.userRole.upsert({
      where: {
        userId_roleId: {
          userId,

          roleId: role.id,
        },
      },

      update: {},

      create: {
        userId,

        roleId: role.id,
      },
    });

    return role;
  }

  async function removeRole(userId: string, code: RoleCode): Promise<void> {
    const role = await prisma.role.findUniqueOrThrow({
      where: {
        code,
      },
    });

    await prisma.userRole.deleteMany({
      where: {
        userId,

        roleId: role.id,
      },
    });
  }

  async function createFixture(roles: readonly RoleCode[] = []) {
    const user = await prisma.user.create({
      data: {
        email: `rbac-e2e-${randomUUID()}@example.test`,

        displayName: 'RBAC E2E User',

        status: UserStatus.ACTIVE,

        emailVerifiedAt: new Date(),
      },
    });

    createdUserIds.push(user.id);

    for (const role of roles) {
      await assignRole(user.id, role);
    }

    const { device, session } = await sessions.createSession({
      userId: user.id,

      clientId: randomUUID(),

      clientType: ClientType.WEB,
    });

    const issued = await accessTokens.issue({
      userId: user.id,

      sessionId: session.id,
    });

    return {
      user,

      device,

      session,

      token: issued.accessToken,
    };
  }

  function get(path: string, token?: string) {
    const httpRequest = request(app.getHttpServer()).get(path);

    if (token !== undefined) {
      httpRequest.set('Authorization', `Bearer ${token}`);
    }

    return httpRequest;
  }

  describe('Authentication requirements', () => {
    it.each([
      AUTHORIZATION_URL,

      ROLES_URL,

      `${ROLES_URL}/ADMIN`,

      PERMISSIONS_URL,
    ])('rejects unauthenticated access to %s', async (path) => {
      await get(path)
        .expect(401)
        .expect('WWW-Authenticate', 'Bearer realm="vidyaverse"');
    });

    it('rejects malformed access tokens', async () => {
      await get(ROLES_URL, 'invalid-token').expect(401);
    });

    it('preserves public liveness access', async () => {
      await get('/api/v1/health/live').expect(200);
    });

    it('preserves public JWKS access', async () => {
      await get('/.well-known/jwks.json').expect(200);
    });

    it('rejects revoked administrator sessions', async () => {
      const fixture = await createFixture([RoleCode.ADMIN]);

      await get(ROLES_URL, fixture.token).expect(200);

      await revocation.revokeSession({
        userId: fixture.user.id,

        sessionId: fixture.session.id,
      });

      await get(ROLES_URL, fixture.token).expect(401);
    });

    it('rejects revoked administrator devices', async () => {
      const fixture = await createFixture([RoleCode.ADMIN]);

      await revocation.revokeDevice({
        userId: fixture.user.id,

        deviceId: fixture.device.id,
      });

      await get(ROLES_URL, fixture.token).expect(401);
    });

    it('rejects suspended administrators', async () => {
      const fixture = await createFixture([RoleCode.ADMIN]);

      await prisma.user.update({
        where: {
          id: fixture.user.id,
        },

        data: {
          status: UserStatus.SUSPENDED,
        },
      });

      await get(ROLES_URL, fixture.token).expect(401);
    });

    it('rejects a token referencing another user session', async () => {
      const administrator = await createFixture([RoleCode.ADMIN]);

      const student = await createFixture([RoleCode.STUDENT]);

      const issued = await accessTokens.issue({
        userId: administrator.user.id,

        sessionId: student.session.id,
      });

      await get(ROLES_URL, issued.accessToken).expect(401);
    });
  });

  describe('Current user authorization', () => {
    it('returns empty authorization for users without roles', async () => {
      const fixture = await createFixture();

      await get(AUTHORIZATION_URL, fixture.token).expect(200).expect({
        userId: fixture.user.id,

        roles: [],

        permissions: [],
      });
    });

    it('returns student authorization', async () => {
      const fixture = await createFixture([RoleCode.STUDENT]);

      const response = await get(AUTHORIZATION_URL, fixture.token).expect(200);

      expect(response.body.userId).toBe(fixture.user.id);

      expect(response.body.roles).toEqual([RoleCode.STUDENT]);

      expect(response.body.permissions).toContain(
        IDENTITY_PERMISSION.LEARNING_ACCESS,
      );
    });

    it('returns parent authorization', async () => {
      const fixture = await createFixture([RoleCode.PARENT]);

      const response = await get(AUTHORIZATION_URL, fixture.token).expect(200);

      expect(response.body.roles).toEqual([RoleCode.PARENT]);

      expect(response.body.permissions).toContain(
        IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ,
      );
    });

    it('returns combined authorization for multiple roles', async () => {
      const fixture = await createFixture([RoleCode.STUDENT, RoleCode.PARENT]);

      const response = await get(AUTHORIZATION_URL, fixture.token).expect(200);

      expect(response.body.roles).toEqual(
        expect.arrayContaining([RoleCode.STUDENT, RoleCode.PARENT]),
      );

      expect(response.body.permissions).toEqual(
        expect.arrayContaining([
          IDENTITY_PERMISSION.LEARNING_ACCESS,

          IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ,
        ]),
      );
    });

    it('does not expose internal database records', async () => {
      const fixture = await createFixture([RoleCode.ADMIN]);

      const response = await get(AUTHORIZATION_URL, fixture.token).expect(200);

      expect(Object.keys(response.body).sort()).toEqual([
        'permissions',

        'roles',

        'userId',
      ]);

      expect(
        response.body.permissions.every(
          (permission: unknown) => typeof permission === 'string',
        ),
      ).toBe(true);
    });

    it('returns secure cache headers', async () => {
      const fixture = await createFixture([RoleCode.STUDENT]);

      await get(AUTHORIZATION_URL, fixture.token)
        .expect(200)
        .expect('Cache-Control', 'no-store')
        .expect('Pragma', 'no-cache');
    });

    it('does not return another user authorization', async () => {
      const student = await createFixture([RoleCode.STUDENT]);

      const administrator = await createFixture([RoleCode.ADMIN]);

      const response = await get(
        `${AUTHORIZATION_URL}?userId=${administrator.user.id}`,

        student.token,
      ).expect(200);

      expect(response.body.userId).toBe(student.user.id);

      expect(response.body.roles).not.toContain(RoleCode.ADMIN);
    });
  });

  describe('Administrative role restrictions', () => {
    it.each([
      RoleCode.STUDENT,

      RoleCode.PARENT,

      RoleCode.SUPPORT_AGENT,

      RoleCode.CONTENT_MANAGER,

      RoleCode.CONTENT_REVIEWER,

      RoleCode.EXAM_MANAGER,
    ])('rejects administrative access for %s', async (role) => {
      const fixture = await createFixture([role]);

      await get(ROLES_URL, fixture.token).expect(403);

      await get(`${ROLES_URL}/ADMIN`, fixture.token).expect(403);

      await get(PERMISSIONS_URL, fixture.token).expect(403);
    });

    it('rejects administrative access for users without roles', async () => {
      const fixture = await createFixture();

      await get(ROLES_URL, fixture.token).expect(403);
    });

    it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
      'allows role catalog access for %s',
      async (role) => {
        const fixture = await createFixture([role]);

        const response = await get(ROLES_URL, fixture.token).expect(200);

        expect(
          response.body.items.map((item: { code: string }) => item.code),
        ).toEqual(expect.arrayContaining(Object.values(RoleCode)));
      },
    );

    it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
      'allows permission catalog access for %s',
      async (role) => {
        const fixture = await createFixture([role]);

        const response = await get(PERMISSIONS_URL, fixture.token).expect(200);

        expect(
          response.body.items.map((item: { code: string }) => item.code),
        ).toEqual(expect.arrayContaining(Object.values(IDENTITY_PERMISSION)));
      },
    );
  });

  describe('Administrative catalog responses', () => {
    it('returns role details', async () => {
      const fixture = await createFixture([RoleCode.ADMIN]);

      const response = await get(`${ROLES_URL}/STUDENT`, fixture.token).expect(
        200,
      );

      expect(response.body.code).toBe(RoleCode.STUDENT);

      expect(
        response.body.permissions.map((item: { code: string }) => item.code),
      ).toContain(IDENTITY_PERMISSION.LEARNING_ACCESS);
    });

    it('rejects invalid role codes', async () => {
      const fixture = await createFixture([RoleCode.ADMIN]);

      await get(`${ROLES_URL}/INVALID_ROLE`, fixture.token).expect(400);
    });

    it('does not expose user assignments in the role catalog', async () => {
      const fixture = await createFixture([RoleCode.ADMIN]);

      const response = await get(ROLES_URL, fixture.token).expect(200);

      for (const role of response.body.items) {
        expect(Object.keys(role).sort()).toEqual([
          'code',

          'description',

          'id',

          'name',

          'permissions',
        ]);
      }
    });

    it.each([ROLES_URL, `${ROLES_URL}/ADMIN`, PERMISSIONS_URL])(
      'returns secure cache headers for %s',
      async (path) => {
        const fixture = await createFixture([RoleCode.ADMIN]);

        await get(path, fixture.token)
          .expect(200)
          .expect('Cache-Control', 'no-store')
          .expect('Pragma', 'no-cache');
      },
    );
  });

  describe('Authorization changes with existing JWTs', () => {
    it('observes role assignment using an existing JWT', async () => {
      const fixture = await createFixture([RoleCode.STUDENT]);

      await get(ROLES_URL, fixture.token).expect(403);

      await assignRole(fixture.user.id, RoleCode.ADMIN);

      await get(ROLES_URL, fixture.token).expect(200);
    });

    it('rejects administrative access after role revocation', async () => {
      const fixture = await createFixture([RoleCode.ADMIN]);

      await get(ROLES_URL, fixture.token).expect(200);

      await removeRole(fixture.user.id, RoleCode.ADMIN);

      await get(ROLES_URL, fixture.token).expect(403);

      await get(PERMISSIONS_URL, fixture.token).expect(403);
    });

    it('preserves ordinary authentication after role revocation', async () => {
      const fixture = await createFixture([RoleCode.ADMIN]);

      await removeRole(fixture.user.id, RoleCode.ADMIN);

      await get('/api/v1/users/me', fixture.token).expect(200);

      await get(AUTHORIZATION_URL, fixture.token).expect(200).expect({
        userId: fixture.user.id,

        roles: [],

        permissions: [],
      });
    });

    it('preserves access through a remaining administrator role', async () => {
      const fixture = await createFixture([
        RoleCode.ADMIN,

        RoleCode.SUPER_ADMIN,
      ]);

      await removeRole(fixture.user.id, RoleCode.ADMIN);

      await get(ROLES_URL, fixture.token).expect(200);

      const response = await get(AUTHORIZATION_URL, fixture.token).expect(200);

      expect(response.body.roles).toEqual([RoleCode.SUPER_ADMIN]);
    });

    it('does not affect another administrator after role revocation', async () => {
      const first = await createFixture([RoleCode.ADMIN]);

      const second = await createFixture([RoleCode.ADMIN]);

      await removeRole(first.user.id, RoleCode.ADMIN);

      await get(ROLES_URL, first.token).expect(403);

      await get(ROLES_URL, second.token).expect(200);
    });
  });

  describe('Permission enforcement', () => {
    it('rejects an administrator without the required permission', async () => {
      const fixture = await createFixture([RoleCode.ADMIN]);

      vi.spyOn(authorization, 'resolve').mockResolvedValueOnce({
        userId: fixture.user.id,

        roles: [RoleCode.ADMIN],

        permissions: [],
      });

      await get(ROLES_URL, fixture.token).expect(403);
    });

    it('does not implicitly authorize SUPER_ADMIN', async () => {
      const fixture = await createFixture([RoleCode.SUPER_ADMIN]);

      vi.spyOn(authorization, 'resolve').mockResolvedValueOnce({
        userId: fixture.user.id,

        roles: [RoleCode.SUPER_ADMIN],

        permissions: [],
      });

      await get(ROLES_URL, fixture.token).expect(403);
    });

    it('rejects a matching permission without an administrative role', async () => {
      const fixture = await createFixture([RoleCode.STUDENT]);

      vi.spyOn(authorization, 'resolve').mockResolvedValueOnce({
        userId: fixture.user.id,

        roles: [RoleCode.STUDENT],

        permissions: [IDENTITY_PERMISSION.ROLE_READ],
      });

      await get(ROLES_URL, fixture.token).expect(403);
    });

    it('requires the endpoint-specific permission', async () => {
      const fixture = await createFixture([RoleCode.ADMIN]);

      vi.spyOn(authorization, 'resolve').mockResolvedValueOnce({
        userId: fixture.user.id,

        roles: [RoleCode.ADMIN],

        permissions: [IDENTITY_PERMISSION.ROLE_READ],
      });

      await get(PERMISSIONS_URL, fixture.token).expect(403);
    });
  });
});
