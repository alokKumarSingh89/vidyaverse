import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import {
  BadRequestException,
  ConflictException,
  type ExecutionContext,
  type INestApplication,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';

import { Test } from '@nestjs/testing';

import request from 'supertest';

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { CurriculumStatus } from '../../../generated/prisma/enums.js';

import { CurriculumAuthenticationGuard } from '../../authentication/guards/curriculum-authentication.guard.js';

import { CurriculumPermissionGuard } from '../../authorization/guards/curriculum-permission.guard.js';

import { CURRICULUM_PERMISSION } from '../../authorization/constants/curriculum-permission.constants.js';

import type { AuthenticatedPrincipal } from '../../authorization/types/authenticated-principal.types.js';

import { EmptyPublicationBodyPipe } from '../pipes/empty-publication-body.pipe.js';

import { CurriculumPublishingService } from '../services/curriculum-publishing.service.js';

import { CurriculumPublicationController } from './curriculum-publication.controller.js';

describe('Curriculum publication REST API', () => {
  let app: INestApplication;

  const userId = randomUUID();
  const sessionId = randomUUID();
  const versionId = randomUUID();

  const prefix = '/api/v1/curriculum-versions';

  const baseUrl = `${prefix}/${versionId}/publication`;

  let principal: AuthenticatedPrincipal | undefined;

  const publishing = {
    submitForReview: vi.fn(),
    approve: vi.fn(),
    requestChanges: vi.fn(),
    reopenDraft: vi.fn(),
    publish: vi.fn(),
    archive: vi.fn(),
  };

  const routes = [
    {
      action: 'submit-for-review',
      method: 'submitForReview',
      permission: CURRICULUM_PERMISSION.SUBMIT_FOR_REVIEW,
      previousStatus: CurriculumStatus.DRAFT,
      status: CurriculumStatus.IN_REVIEW,
    },
    {
      action: 'approve',
      method: 'approve',
      permission: CURRICULUM_PERMISSION.APPROVE,
      previousStatus: CurriculumStatus.IN_REVIEW,
      status: CurriculumStatus.APPROVED,
    },
    {
      action: 'request-changes',
      method: 'requestChanges',
      permission: CURRICULUM_PERMISSION.REQUEST_CHANGES,
      previousStatus: CurriculumStatus.IN_REVIEW,
      status: CurriculumStatus.CHANGES_REQUESTED,
    },
    {
      action: 'reopen-draft',
      method: 'reopenDraft',
      permission: CURRICULUM_PERMISSION.REOPEN_DRAFT,
      previousStatus: CurriculumStatus.CHANGES_REQUESTED,
      status: CurriculumStatus.DRAFT,
    },
    {
      action: 'publish',
      method: 'publish',
      permission: CURRICULUM_PERMISSION.PUBLISH,
      previousStatus: CurriculumStatus.APPROVED,
      status: CurriculumStatus.PUBLISHED,
    },
    {
      action: 'archive',
      method: 'archive',
      permission: CURRICULUM_PERMISSION.ARCHIVE,
      previousStatus: CurriculumStatus.PUBLISHED,
      status: CurriculumStatus.ARCHIVED,
    },
  ] as const;

  function authorize(...permissions: string[]) {
    principal = {
      userId,
      sessionId,
      permissions,
    };
  }

  function expectNoPublicationOperation() {
    for (const operation of Object.values(publishing)) {
      expect(operation).not.toHaveBeenCalled();
    }
  }

  function post(action: string) {
    return request(app.getHttpServer()).post(`${baseUrl}/${action}`);
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [CurriculumPublicationController],

      providers: [
        CurriculumPermissionGuard,
        EmptyPublicationBodyPipe,
        {
          provide: CurriculumPublishingService,
          useValue: publishing,
        },
      ],
    })
      .overrideGuard(CurriculumAuthenticationGuard)
      .useValue({
        canActivate(context: ExecutionContext): boolean {
          if (!principal) {
            throw new UnauthorizedException();
          }

          const req = context.switchToHttp().getRequest<{
            principal?: AuthenticatedPrincipal;
          }>();

          req.principal = principal;

          return true;
        },
      })
      .compile();

    app = module.createNestApplication();

    app.setGlobalPrefix('api/v1');

    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
        forbidUnknownValues: true,
        transformOptions: {
          enableImplicitConversion: false,
        },
      }),
    );

    await app.init();
  });

  beforeEach(() => {
    vi.resetAllMocks();

    authorize(...routes.map((route) => route.permission));

    for (const route of routes) {
      publishing[route.method].mockResolvedValue({
        versionId,
        previousStatus: route.previousStatus,
        status: route.status,
        archivedVersionCount: 0,
        publishedAt:
          route.status === CurriculumStatus.PUBLISHED ? new Date('2026-01-01T00:00:00.000Z') : null,
      });
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('Successful publication operations', () => {
    it.each(routes)('executes $action with its own permission', async (route) => {
      authorize(route.permission);

      const response = await post(route.action).send({}).expect(200);

      expect(response.body).toMatchObject({
        versionId,
        previousStatus: route.previousStatus,
        status: route.status,
        archivedVersionCount: 0,
      });

      expect(publishing[route.method]).toHaveBeenCalledExactlyOnceWith({
        versionId,
        actorUserId: userId,
      });

      for (const other of routes) {
        if (other.method !== route.method) {
          expect(publishing[other.method]).not.toHaveBeenCalled();
        }
      }
    });

    it.each(routes)('accepts an omitted body for $action', async (route) => {
      await post(route.action).expect(200);

      expect(publishing[route.method]).toHaveBeenCalledTimes(1);
    });

    it('preserves superseded version counts', async () => {
      publishing.publish.mockResolvedValue({
        versionId,
        previousStatus: CurriculumStatus.APPROVED,
        status: CurriculumStatus.PUBLISHED,
        archivedVersionCount: 1,
        publishedAt: new Date('2026-01-01T00:00:00.000Z'),
      });

      const response = await post('publish').send({}).expect(200);

      expect(response.body.archivedVersionCount).toBe(1);

      expect(response.body.publishedAt).toBe('2026-01-01T00:00:00.000Z');
    });
  });

  describe('Authentication and authorization', () => {
    it.each(routes)('rejects unauthenticated $action', async (route) => {
      principal = undefined;

      await post(route.action).send({}).expect(401);

      expectNoPublicationOperation();
    });

    it.each(routes)('rejects READ permission for $action', async (route) => {
      authorize(CURRICULUM_PERMISSION.READ);

      await post(route.action).send({}).expect(403);

      expectNoPublicationOperation();
    });

    it.each(routes)('rejects UPDATE permission for $action', async (route) => {
      authorize(CURRICULUM_PERMISSION.UPDATE);

      await post(route.action).send({}).expect(403);

      expectNoPublicationOperation();
    });

    const permissionIsolationCases = routes.flatMap((target) =>
      routes
        .filter((granted) => granted.permission !== target.permission)
        .map((granted) => ({
          action: target.action,
          grantedPermission: granted.permission,
        })),
    );

    it.each(permissionIsolationCases)(
      'rejects $grantedPermission for $action',
      async ({ action, grantedPermission }) => {
        authorize(grantedPermission);

        await post(action).send({}).expect(403);

        expectNoPublicationOperation();
      },
    );

    it.each(routes)('ignores untrusted actor headers for $action', async (route) => {
      await post(route.action)
        .set('X-User-Id', randomUUID())
        .set('X-Actor-User-Id', randomUUID())
        .send({})
        .expect(200);

      expect(publishing[route.method]).toHaveBeenCalledWith({
        versionId,
        actorUserId: userId,
      });
    });
  });

  describe('Request validation', () => {
    it.each(routes)('rejects invalid version identifiers for $action', async (route) => {
      await request(app.getHttpServer())
        .post(`${prefix}/invalid/publication/${route.action}`)
        .send({})
        .expect(400);

      expectNoPublicationOperation();
    });

    it.each(routes)('rejects actor impersonation for $action', async (route) => {
      await post(route.action)
        .send({
          actorUserId: randomUUID(),
        })
        .expect(400);

      expectNoPublicationOperation();
    });

    it.each(routes)('rejects status injection for $action', async (route) => {
      await post(route.action)
        .send({
          status: CurriculumStatus.PUBLISHED,
        })
        .expect(400);

      expectNoPublicationOperation();
    });

    it.each(routes)('rejects unknown request properties for $action', async (route) => {
      await post(route.action)
        .send({
          unexpected: true,
        })
        .expect(400);

      expectNoPublicationOperation();
    });

    it.each(routes)('rejects array request bodies for $action', async (route) => {
      await post(route.action).send([]).expect(400);

      expectNoPublicationOperation();
    });

    it('rejects unknown publication actions', async () => {
      await post('force-publish').send({}).expect(404);

      expectNoPublicationOperation();
    });
  });

  describe('Business error propagation', () => {
    it.each(routes)('preserves invalid transition conflicts for $action', async (route) => {
      publishing[route.method].mockRejectedValue(
        new ConflictException('Invalid curriculum transition'),
      );

      await post(route.action).send({}).expect(409);
    });

    it.each(routes)('preserves missing resource responses for $action', async (route) => {
      publishing[route.method].mockRejectedValue(
        new NotFoundException('Curriculum version not found'),
      );

      await post(route.action).send({}).expect(404);
    });

    it.each(routes)('preserves service unavailable responses for $action', async (route) => {
      publishing[route.method].mockRejectedValue(
        new ServiceUnavailableException('Curriculum temporarily unavailable'),
      );

      await post(route.action).send({}).expect(503);
    });

    it('preserves publication validation failures', async () => {
      publishing.publish.mockRejectedValue(new BadRequestException('Curriculum validation failed'));

      await post('publish').send({}).expect(400);
    });
  });
});
