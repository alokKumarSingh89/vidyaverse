import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { APP_GUARD } from '@nestjs/core';

import { Test } from '@nestjs/testing';

import request from 'supertest';

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { RoleCode } from '../src/generated/prisma/enums.js';

import { configureApplication } from '../src/config/app.configuration.js';

import type { AuthenticatedPrincipal } from '../src/modules/token/types/access-token.types.js';

import { AdminRoleManagementController } from '../src/modules/authorization/controllers/admin-role-management.controller.js';

import { RoleManagementService } from '../src/modules/authorization/services/role-management.service.js';

import { AuthorizationService } from '../src/modules/authorization/services/authorization.service.js';

import { AuthorizationGuard } from '../src/modules/authorization/guards/authorization.guard.js';

import { AdminRateLimitGuard } from '../src/modules/authorization/guards/admin-rate-limit.guard.js';

import { RateLimitService } from '../src/modules/rate-limit/services/rate-limit.service.js';

import { IDENTITY_PERMISSION } from '../src/modules/authorization/constants/permission.constants.js';

import { ADMIN_RATE_LIMIT_POLICY } from '../src/modules/authorization/constants/admin-rate-limit.constants.js';

const actorUserId = '11111111-1111-4111-8111-111111111111';

const actorSessionId = '22222222-2222-4222-8222-222222222222';

const targetUserId = '33333333-3333-4333-8333-333333333333';

const principal = {
  userId: actorUserId,

  sessionId: actorSessionId,

  tokenId: '44444444-4444-4444-8444-444444444444',

  issuedAt: 100,

  expiresAt: 400,
} satisfies AuthenticatedPrincipal;

@Injectable()
class TestAuthenticationGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{
      headers: {
        authorization?: string;
      };

      user?: AuthenticatedPrincipal;
    }>();

    if (req.headers.authorization !== 'Bearer test-access-token') {
      throw new UnauthorizedException();
    }

    req.user = principal;

    return true;
  }
}

describe('Administrative role management HTTP contract', () => {
  let app: INestApplication;

  const roleManagement = {
    listUserRoles: vi.fn(),

    assignRole: vi.fn(),

    revokeRole: vi.fn(),
  };

  const authorization = {
    resolve: vi.fn(),
  };

  const rateLimiter = {
    consume: vi.fn(),
  };

  const endpoint = `/api/v1/admin/users/${targetUserId}/roles`;

  const roleEndpoint = `${endpoint}/${RoleCode.CONTENT_MANAGER}`;

  const token = 'Bearer test-access-token';

  const stepUpAuthorization = 'a'.repeat(43);

  const actor = {
    userId: actorUserId,

    sessionId: actorSessionId,
  };

  const mutationResult = {
    success: true,

    userId: targetUserId,

    roleCode: RoleCode.CONTENT_MANAGER,

    changed: true,

    revokedSessions: 1,
  };

  const allowedRateLimit = {
    allowed: true,

    limit: 10,

    remaining: 9,

    retryAfterSeconds: 0,

    resetAfterSeconds: 60,
  };

  function useAuthorization(
    roles: string[],

    permissions: string[],
  ): void {
    authorization.resolve.mockResolvedValue({
      userId: actorUserId,

      roles,

      permissions,
    });
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AdminRoleManagementController],

      providers: [
        {
          provide: RoleManagementService,

          useValue: roleManagement,
        },

        {
          provide: AuthorizationService,

          useValue: authorization,
        },

        {
          provide: RateLimitService,

          useValue: rateLimiter,
        },

        AdminRateLimitGuard,

        {
          provide: APP_GUARD,

          useClass: TestAuthenticationGuard,
        },

        {
          provide: APP_GUARD,

          useClass: AuthorizationGuard,
        },
      ],
    }).compile();

    app = module.createNestApplication();

    configureApplication(app);

    await app.init();
  });

  beforeEach(() => {
    vi.resetAllMocks();

    useAuthorization(
      [RoleCode.ADMIN],

      [
        IDENTITY_PERMISSION.ROLE_READ,
        IDENTITY_PERMISSION.ROLE_ASSIGN,
        IDENTITY_PERMISSION.ROLE_REVOKE,
      ],
    );

    roleManagement.listUserRoles.mockResolvedValue({
      userId: targetUserId,

      roles: [
        {
          code: RoleCode.STUDENT,

          name: 'Student',

          assignedAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
    });

    roleManagement.assignRole.mockResolvedValue(mutationResult);

    roleManagement.revokeRole.mockResolvedValue(mutationResult);

    rateLimiter.consume.mockImplementation(
      async (policy: { limit: number }) => ({
        ...allowedRateLimit,

        limit: policy.limit,

        remaining: policy.limit - 1,
      }),
    );
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('Authentication', () => {
    it('rejects unauthenticated role listing', async () => {
      await request(app.getHttpServer()).get(endpoint).expect(401);

      expect(roleManagement.listUserRoles).not.toHaveBeenCalled();

      expect(rateLimiter.consume).not.toHaveBeenCalled();
    });

    it('rejects unauthenticated assignment', async () => {
      await request(app.getHttpServer()).put(roleEndpoint).expect(401);

      expect(roleManagement.assignRole).not.toHaveBeenCalled();

      expect(rateLimiter.consume).not.toHaveBeenCalled();
    });

    it('rejects unauthenticated revocation', async () => {
      await request(app.getHttpServer()).delete(roleEndpoint).expect(401);

      expect(roleManagement.revokeRole).not.toHaveBeenCalled();
    });
  });

  describe('Authorization', () => {
    it.each([
      RoleCode.STUDENT,
      RoleCode.PARENT,
      RoleCode.CONTENT_MANAGER,
      RoleCode.EXAM_MANAGER,
      RoleCode.CONTENT_REVIEWER,
      RoleCode.SUPPORT_AGENT,
    ])('rejects role listing for %s', async (roleCode) => {
      useAuthorization(
        [roleCode],

        [IDENTITY_PERMISSION.ROLE_READ],
      );

      await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', token)
        .expect(403);

      expect(roleManagement.listUserRoles).not.toHaveBeenCalled();

      expect(rateLimiter.consume).not.toHaveBeenCalled();
    });

    it('rejects users without roles', async () => {
      useAuthorization([], []);

      await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', token)
        .expect(403);
    });

    it('requires explicit read permission', async () => {
      useAuthorization([RoleCode.ADMIN], []);

      await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', token)
        .expect(403);
    });

    it('requires explicit assignment permission', async () => {
      useAuthorization(
        [RoleCode.ADMIN],

        [IDENTITY_PERMISSION.ROLE_READ],
      );

      await request(app.getHttpServer())
        .put(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect(403);

      expect(roleManagement.assignRole).not.toHaveBeenCalled();

      expect(rateLimiter.consume).not.toHaveBeenCalled();
    });

    it('requires explicit revocation permission', async () => {
      useAuthorization(
        [RoleCode.ADMIN],

        [IDENTITY_PERMISSION.ROLE_ASSIGN],
      );

      await request(app.getHttpServer())
        .delete(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect(403);

      expect(roleManagement.revokeRole).not.toHaveBeenCalled();
    });

    it('does not bypass permissions for SUPER_ADMIN', async () => {
      useAuthorization([RoleCode.SUPER_ADMIN], []);

      await request(app.getHttpServer())
        .put(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect(403);
    });
  });

  describe('Request validation', () => {
    it('rejects invalid target UUIDs', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/admin/users/invalid/roles')
        .set('Authorization', token)
        .expect(400);

      expect(roleManagement.listUserRoles).not.toHaveBeenCalled();
    });

    it('rejects invalid assignment role codes', async () => {
      await request(app.getHttpServer())
        .put(`${endpoint}/INVALID`)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect(400);

      expect(roleManagement.assignRole).not.toHaveBeenCalled();
    });

    it('rejects invalid revocation role codes', async () => {
      await request(app.getHttpServer())
        .delete(`${endpoint}/INVALID`)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect(400);

      expect(roleManagement.revokeRole).not.toHaveBeenCalled();
    });
  });

  describe('Role listing', () => {
    it('returns assigned roles', async () => {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', token)
        .expect(200);

      expect(response.body).toEqual({
        userId: targetUserId,

        roles: [
          {
            code: RoleCode.STUDENT,

            name: 'Student',

            assignedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      });
    });

    it('prevents response caching', async () => {
      await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', token)
        .expect('Cache-Control', 'no-store')
        .expect('Pragma', 'no-cache')
        .expect(200);
    });

    it('uses the authenticated actor', async () => {
      await request(app.getHttpServer())
        .get(endpoint)
        .query({
          actorUserId: targetUserId,
        })
        .set('Authorization', token)
        .expect(200);

      expect(roleManagement.listUserRoles).toHaveBeenCalledExactlyOnceWith({
        actor,

        targetUserId,
      });
    });
  });

  describe('Role assignment', () => {
    it('returns successful assignment', async () => {
      const response = await request(app.getHttpServer())
        .put(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect(200);

      expect(response.body).toEqual(mutationResult);
    });

    it('ignores actor and role from request body', async () => {
      await request(app.getHttpServer())
        .put(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .send({
          actorUserId: targetUserId,

          roleCode: RoleCode.SUPER_ADMIN,
        })
        .expect(200);

      expect(roleManagement.assignRole).toHaveBeenCalledExactlyOnceWith({
        authorization: stepUpAuthorization,
        actor,

        targetUserId,

        roleCode: RoleCode.CONTENT_MANAGER,
      });
    });

    it('returns no-change assignments', async () => {
      roleManagement.assignRole.mockResolvedValue({
        ...mutationResult,

        changed: false,

        revokedSessions: 0,
      });

      const response = await request(app.getHttpServer())
        .put(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect(200);

      expect(response.body).toMatchObject({
        changed: false,

        revokedSessions: 0,
      });
    });

    it('prevents response caching', async () => {
      await request(app.getHttpServer())
        .put(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect('Cache-Control', 'no-store')
        .expect(200);
    });
  });

  describe('Role revocation', () => {
    it('returns successful revocation', async () => {
      const response = await request(app.getHttpServer())
        .delete(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect(200);

      expect(response.body).toEqual(mutationResult);
    });

    it('uses authenticated actor and URL parameters', async () => {
      await request(app.getHttpServer())
        .delete(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect(200);

      expect(roleManagement.revokeRole).toHaveBeenCalledExactlyOnceWith({
        authorization: stepUpAuthorization,
        actor,

        targetUserId,

        roleCode: RoleCode.CONTENT_MANAGER,
      });
    });

    it('returns no-change revocations', async () => {
      roleManagement.revokeRole.mockResolvedValue({
        ...mutationResult,

        changed: false,

        revokedSessions: 0,
      });

      const response = await request(app.getHttpServer())
        .delete(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect(200);

      expect(response.body).toMatchObject({
        changed: false,

        revokedSessions: 0,
      });
    });

    it('prevents response caching', async () => {
      await request(app.getHttpServer())
        .delete(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect('Cache-Control', 'no-store')
        .expect(200);
    });
  });

  describe('Administrative rate limiting', () => {
    it('applies the role-read policy', async () => {
      await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', token)
        .expect('X-RateLimit-Limit', '60')
        .expect('X-RateLimit-Remaining', '59')
        .expect(200);

      expect(rateLimiter.consume).toHaveBeenCalledExactlyOnceWith(
        ADMIN_RATE_LIMIT_POLICY.ROLE_READ,

        `admin-user:${actorUserId}`,
      );
    });

    it('applies the role-assignment policy', async () => {
      await request(app.getHttpServer())
        .put(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect('X-RateLimit-Limit', '10')
        .expect(200);

      expect(rateLimiter.consume).toHaveBeenCalledExactlyOnceWith(
        ADMIN_RATE_LIMIT_POLICY.ROLE_ASSIGN,

        `admin-user:${actorUserId}`,
      );
    });

    it('applies the role-revocation policy', async () => {
      await request(app.getHttpServer())
        .delete(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect(200);

      expect(rateLimiter.consume).toHaveBeenCalledExactlyOnceWith(
        ADMIN_RATE_LIMIT_POLICY.ROLE_REVOKE,

        `admin-user:${actorUserId}`,
      );
    });

    it('rejects exhausted read limits', async () => {
      rateLimiter.consume.mockResolvedValue({
        ...allowedRateLimit,

        allowed: false,

        limit: 60,

        remaining: 0,

        retryAfterSeconds: 25,
      });

      await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', token)
        .expect('Retry-After', '25')
        .expect('Cache-Control', 'no-store')
        .expect(429);

      expect(roleManagement.listUserRoles).not.toHaveBeenCalled();
    });

    it('rejects exhausted assignment limits', async () => {
      rateLimiter.consume.mockResolvedValue({
        ...allowedRateLimit,

        allowed: false,

        remaining: 0,

        retryAfterSeconds: 40,
      });

      await request(app.getHttpServer())
        .put(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect('Retry-After', '40')
        .expect(429);

      expect(roleManagement.assignRole).not.toHaveBeenCalled();
    });

    it('rejects exhausted revocation limits', async () => {
      rateLimiter.consume.mockResolvedValue({
        ...allowedRateLimit,

        allowed: false,

        remaining: 0,

        retryAfterSeconds: 20,
      });

      await request(app.getHttpServer())
        .delete(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect(429);

      expect(roleManagement.revokeRole).not.toHaveBeenCalled();
    });

    it('fails closed during Redis failures', async () => {
      rateLimiter.consume.mockRejectedValue(new Error('Redis unavailable'));

      await request(app.getHttpServer())
        .put(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect(503);

      expect(roleManagement.assignRole).not.toHaveBeenCalled();
    });

    it('rate-limits SUPER_ADMIN requests', async () => {
      useAuthorization(
        [RoleCode.SUPER_ADMIN],

        [IDENTITY_PERMISSION.ROLE_ASSIGN],
      );

      rateLimiter.consume.mockResolvedValue({
        ...allowedRateLimit,

        allowed: false,

        remaining: 0,

        retryAfterSeconds: 15,
      });

      await request(app.getHttpServer())
        .put(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .expect(429);

      expect(roleManagement.assignRole).not.toHaveBeenCalled();
    });

    it('does not trust forwarded IP headers for the user key', async () => {
      const response = await request(app.getHttpServer())
        .put(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', stepUpAuthorization)
        .set('X-Forwarded-For', '192.0.2.10');

      console.error('REQUEST URL:', roleEndpoint);

      console.error('RESPONSE STATUS:', response.status);

      console.error('RESPONSE BODY:', response.body);

      console.error('RATE LIMIT CALLS:', rateLimiter.consume.mock.calls);

      console.error('ASSIGN ROLE CALLS:', roleManagement.assignRole.mock.calls);

      expect(response.status).toBe(200);

      expect(rateLimiter.consume).toHaveBeenCalledExactlyOnceWith(
        ADMIN_RATE_LIMIT_POLICY.ROLE_ASSIGN,
        `admin-user:${actorUserId}`,
      );
    });
  });

  describe('Mandatory step-up HTTP header', () => {
    it('rejects assignment without step-up authorization', async () => {
      await request(app.getHttpServer())
        .put(roleEndpoint)
        .set('Authorization', token)
        .expect(403);

      expect(roleManagement.assignRole).not.toHaveBeenCalled();
    });

    it('rejects revocation without step-up authorization', async () => {
      await request(app.getHttpServer())
        .delete(roleEndpoint)
        .set('Authorization', token)
        .expect(403);

      expect(roleManagement.revokeRole).not.toHaveBeenCalled();
    });

    it('rejects malformed step-up authorization', async () => {
      await request(app.getHttpServer())
        .put(roleEndpoint)
        .set('Authorization', token)
        .set('X-Step-Up-Authorization', 'invalid')
        .expect(403);

      expect(roleManagement.assignRole).not.toHaveBeenCalled();
    });

    it('does not accept step-up authorization from the request body', async () => {
      await request(app.getHttpServer())
        .put(roleEndpoint)
        .set('Authorization', token)
        .send({
          authorization: stepUpAuthorization,
        })
        .expect(403);

      expect(roleManagement.assignRole).not.toHaveBeenCalled();
    });
  });
});
