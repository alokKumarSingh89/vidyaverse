import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import request from 'supertest';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  ClientType,
  RoleCode,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { AccessTokenService } from '../src/modules/token/services/access-token.service.js';

import { IDENTITY_PERMISSION } from '../src/modules/authorization/constants/permission.constants.js';

import { seedAuthorization } from '../prisma/seed/authorization.seed.js';

describe('Authorization permission revocation integration', () => {
  let app: INestApplication;

  let prisma: PrismaService;

  let sessions: SessionService;

  let accessTokens: AccessTokenService;

  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');

    if (
      process.env.NODE_ENV !== 'test' ||
      !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
      databaseUrl.pathname !== '/identity_test_db' ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error(
        'Permission revocation tests require an isolated test environment',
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

    accessTokens = app.get(AccessTokenService);

    await seedAuthorization(prisma);
  });

  afterAll(async () => {
    await app?.close();
  });

  it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
    'observes permission removal and restoration for %s using the same JWT',
    async (roleCode) => {
      const role = await prisma.role.findUniqueOrThrow({
        where: {
          code: roleCode,
        },
      });

      const permission = await prisma.permission.findUniqueOrThrow({
        where: {
          code: IDENTITY_PERMISSION.ROLE_READ,
        },
      });

      const mapping = {
        roleId: role.id,

        permissionId: permission.id,
      };

      await prisma.rolePermission.findUniqueOrThrow({
        where: {
          roleId_permissionId: mapping,
        },
      });

      const user = await prisma.user.create({
        data: {
          email: `permission-revocation-${randomUUID()}@example.test`,

          displayName: 'Permission Revocation Test',

          status: UserStatus.ACTIVE,

          emailVerifiedAt: new Date(),
        },
      });

      try {
        await prisma.userRole.create({
          data: {
            userId: user.id,

            roleId: role.id,
          },
        });

        const { session } = await sessions.createSession({
          userId: user.id,

          clientId: randomUUID(),

          clientType: ClientType.WEB,
        });

        const issued = await accessTokens.issue({
          userId: user.id,

          sessionId: session.id,
        });

        const token = issued.accessToken;

        function get(path: string) {
          return request(app.getHttpServer())
            .get(path)
            .set('Authorization', `Bearer ${token}`);
        }

        await get('/api/v1/admin/roles').expect(200);

        await prisma.rolePermission.delete({
          where: {
            roleId_permissionId: mapping,
          },
        });

        await get('/api/v1/admin/roles').expect(403);

        await get('/api/v1/admin/permissions').expect(200);

        const response = await get('/api/v1/users/me/authorization').expect(
          200,
        );

        expect(response.body.roles).toContain(roleCode);

        expect(response.body.permissions).not.toContain(
          IDENTITY_PERMISSION.ROLE_READ,
        );

        await prisma.rolePermission.upsert({
          where: {
            roleId_permissionId: mapping,
          },

          update: {},

          create: mapping,
        });

        await get('/api/v1/admin/roles').expect(200);
      } finally {
        try {
          await prisma.rolePermission.upsert({
            where: {
              roleId_permissionId: mapping,
            },

            update: {},

            create: mapping,
          });
        } finally {
          await prisma.user.delete({
            where: {
              id: user.id,
            },
          });
        }
      }
    },
  );
});
