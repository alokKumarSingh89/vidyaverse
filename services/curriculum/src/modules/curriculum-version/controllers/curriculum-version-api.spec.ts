import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import {
  ConflictException,
  type ExecutionContext,
  type INestApplication,
  NotFoundException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';

import { Test } from '@nestjs/testing';

import request from 'supertest';

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { CurriculumAuthenticationGuard } from '../../authentication/guards/curriculum-authentication.guard.js';

import { CurriculumPermissionGuard } from '../../authorization/guards/curriculum-permission.guard.js';

import { CURRICULUM_PERMISSION } from '../../authorization/constants/curriculum-permission.constants.js';

import type { AuthenticatedPrincipal } from '../../authorization/types/authenticated-principal.types.js';

import { CurriculumCloningService } from '../services/curriculum-cloning.service.js';

import { CurriculumHierarchyService } from '../services/curriculum-hierarchy.service.js';

import { ConceptPrerequisiteService } from '../services/concept-prerequisite.service.js';

import { CurriculumCloningController } from './curriculum-cloning.controller.js';

import { CurriculumHierarchyController } from './curriculum-hierarchy.controller.js';

import { ConceptPrerequisiteController } from './concept-prerequisite.controller.js';

describe('Curriculum version management REST API', () => {
  let app: INestApplication;

  const userId = randomUUID();
  const sessionId = randomUUID();

  const versionId = randomUUID();
  const clonedVersionId = randomUUID();

  const unitId = randomUUID();
  const parentUnitId = randomUUID();

  const conceptId = randomUUID();
  const prerequisiteConceptId = randomUUID();

  const prefix = '/api/v1/curriculum-versions';

  const cloneUrl = `${prefix}/${versionId}/clone`;

  const moveUrl = `${prefix}/${versionId}/units/${unitId}/parent`;

  const prerequisiteUrl = `${prefix}/${versionId}/concepts/${conceptId}/prerequisites`;

  const cloning = {
    clone: vi.fn(),
  };

  const hierarchy = {
    moveUnit: vi.fn(),
  };

  const prerequisites = {
    add: vi.fn(),
  };

  let principal: AuthenticatedPrincipal | undefined;

  const authenticationGuard = {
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
  };

  function authorize(...permissions: string[]) {
    principal = {
      userId,
      sessionId,
      permissions,
    };
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [
        CurriculumCloningController,
        CurriculumHierarchyController,
        ConceptPrerequisiteController,
      ],

      providers: [
        CurriculumPermissionGuard,
        {
          provide: CurriculumCloningService,
          useValue: cloning,
        },
        {
          provide: CurriculumHierarchyService,
          useValue: hierarchy,
        },
        {
          provide: ConceptPrerequisiteService,
          useValue: prerequisites,
        },
      ],
    })
      .overrideGuard(CurriculumAuthenticationGuard)
      .useValue(authenticationGuard)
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

    authorize(CURRICULUM_PERMISSION.CLONE, CURRICULUM_PERMISSION.UPDATE);

    cloning.clone.mockResolvedValue({
      sourceVersionId: versionId,
      versionId: clonedVersionId,
      version: 2,
      clonedUnits: 2,
      clonedConcepts: 3,
      clonedObjectives: 4,
      clonedExperiences: 1,
      clonedPrerequisites: 1,
      clonedTranslations: 2,
    });

    hierarchy.moveUnit.mockResolvedValue({
      id: unitId,
      parentUnitId,
    });

    prerequisites.add.mockResolvedValue({
      conceptId,
      prerequisiteConceptId,
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('Curriculum cloning', () => {
    it('clones a curriculum version', async () => {
      const response = await request(app.getHttpServer())
        .post(cloneUrl)
        .send({
          title: 'Mathematics Version 2',
          changeSummary: 'Updated learning content',
        })
        .expect(201);

      expect(response.body.versionId).toBe(clonedVersionId);

      expect(cloning.clone).toHaveBeenCalledWith({
        sourceVersionId: versionId,
        actorUserId: userId,
        title: 'Mathematics Version 2',
        changeSummary: 'Updated learning content',
      });
    });

    it('supports an empty clone request', async () => {
      await request(app.getHttpServer()).post(cloneUrl).send({}).expect(201);

      expect(cloning.clone).toHaveBeenCalledWith({
        sourceVersionId: versionId,
        actorUserId: userId,
      });
    });

    it('normalizes clone title whitespace', async () => {
      await request(app.getHttpServer())
        .post(cloneUrl)
        .send({
          title: '  Mathematics  ',
        })
        .expect(201);

      expect(cloning.clone).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Mathematics',
        }),
      );
    });

    it('rejects actor impersonation through the body', async () => {
      await request(app.getHttpServer())
        .post(cloneUrl)
        .send({
          actorUserId: randomUUID(),
        })
        .expect(400);

      expect(cloning.clone).not.toHaveBeenCalled();
    });

    it('rejects an invalid source version identifier', async () => {
      await request(app.getHttpServer()).post(`${prefix}/invalid/clone`).send({}).expect(400);

      expect(cloning.clone).not.toHaveBeenCalled();
    });

    it.each([
      { title: '' },
      { title: 'a'.repeat(201) },
      { title: null },
      { title: 123 },
      { changeSummary: 'a'.repeat(5001) },
    ])('rejects invalid clone payload %j', async (body) => {
      await request(app.getHttpServer()).post(cloneUrl).send(body).expect(400);

      expect(cloning.clone).not.toHaveBeenCalled();
    });

    it('preserves cloning conflict responses', async () => {
      cloning.clone.mockRejectedValue(new ConflictException('Version cannot be cloned'));

      await request(app.getHttpServer()).post(cloneUrl).send({}).expect(409);
    });

    it('preserves missing version responses', async () => {
      cloning.clone.mockRejectedValue(new NotFoundException('Version not found'));

      await request(app.getHttpServer()).post(cloneUrl).send({}).expect(404);
    });
  });

  describe('Curriculum hierarchy', () => {
    it('moves a unit to another parent', async () => {
      await request(app.getHttpServer()).patch(moveUrl).send({ parentUnitId }).expect(200);

      expect(hierarchy.moveUnit).toHaveBeenCalledWith({
        versionId,
        unitId,
        parentUnitId,
      });
    });

    it('moves a unit to the root level', async () => {
      await request(app.getHttpServer()).patch(moveUrl).send({ parentUnitId: null }).expect(200);

      expect(hierarchy.moveUnit).toHaveBeenCalledWith({
        versionId,
        unitId,
        parentUnitId: null,
      });
    });

    it.each([
      {},
      { parentUnitId: 'invalid' },
      { parentUnitId: 123 },
      { parentUnitId, versionId: randomUUID() },
    ])('rejects invalid hierarchy payload %j', async (body) => {
      await request(app.getHttpServer()).patch(moveUrl).send(body).expect(400);

      expect(hierarchy.moveUnit).not.toHaveBeenCalled();
    });

    it('rejects invalid unit identifiers', async () => {
      await request(app.getHttpServer())
        .patch(`${prefix}/${versionId}/units/invalid/parent`)
        .send({ parentUnitId })
        .expect(400);

      expect(hierarchy.moveUnit).not.toHaveBeenCalled();
    });

    it('preserves hierarchy conflicts', async () => {
      hierarchy.moveUnit.mockRejectedValue(new ConflictException('Curriculum is not editable'));

      await request(app.getHttpServer()).patch(moveUrl).send({ parentUnitId }).expect(409);
    });
  });

  describe('Concept prerequisites', () => {
    it('adds a concept prerequisite', async () => {
      await request(app.getHttpServer())
        .post(prerequisiteUrl)
        .send({ prerequisiteConceptId })
        .expect(201);

      expect(prerequisites.add).toHaveBeenCalledWith({
        versionId,
        conceptId,
        prerequisiteConceptId,
      });
    });

    it.each([
      {},
      { prerequisiteConceptId: null },
      { prerequisiteConceptId: 'invalid' },
      { prerequisiteConceptId: 123 },
      { prerequisiteConceptId, actorUserId: randomUUID() },
    ])('rejects invalid prerequisite payload %j', async (body) => {
      await request(app.getHttpServer()).post(prerequisiteUrl).send(body).expect(400);

      expect(prerequisites.add).not.toHaveBeenCalled();
    });

    it('rejects invalid concept identifiers', async () => {
      await request(app.getHttpServer())
        .post(`${prefix}/${versionId}/concepts/invalid/prerequisites`)
        .send({ prerequisiteConceptId })
        .expect(400);

      expect(prerequisites.add).not.toHaveBeenCalled();
    });

    it('preserves prerequisite conflicts', async () => {
      prerequisites.add.mockRejectedValue(new ConflictException('Curriculum is not editable'));

      await request(app.getHttpServer())
        .post(prerequisiteUrl)
        .send({ prerequisiteConceptId })
        .expect(409);
    });
  });

  describe('Authentication and authorization', () => {
    const routes = [
      {
        method: 'post' as const,
        url: cloneUrl,
        body: {},
      },
      {
        method: 'patch' as const,
        url: moveUrl,
        body: { parentUnitId },
      },
      {
        method: 'post' as const,
        url: prerequisiteUrl,
        body: { prerequisiteConceptId },
      },
    ];

    it.each(routes)('rejects unauthenticated $method $url', async ({ method, url, body }) => {
      principal = undefined;

      await request(app.getHttpServer())[method](url).send(body).expect(401);

      expect(cloning.clone).not.toHaveBeenCalled();
      expect(hierarchy.moveUnit).not.toHaveBeenCalled();
      expect(prerequisites.add).not.toHaveBeenCalled();
    });

    it.each(routes)(
      'rejects insufficient permissions for $method $url',
      async ({ method, url, body }) => {
        authorize(CURRICULUM_PERMISSION.READ);

        await request(app.getHttpServer())[method](url).send(body).expect(403);

        expect(cloning.clone).not.toHaveBeenCalled();
        expect(hierarchy.moveUnit).not.toHaveBeenCalled();
        expect(prerequisites.add).not.toHaveBeenCalled();
      },
    );

    it('does not allow UPDATE permission to clone', async () => {
      authorize(CURRICULUM_PERMISSION.UPDATE);

      await request(app.getHttpServer()).post(cloneUrl).send({}).expect(403);

      expect(cloning.clone).not.toHaveBeenCalled();
    });

    it('does not allow CLONE permission to move units', async () => {
      authorize(CURRICULUM_PERMISSION.CLONE);

      await request(app.getHttpServer()).patch(moveUrl).send({ parentUnitId }).expect(403);

      expect(hierarchy.moveUnit).not.toHaveBeenCalled();
    });

    it('does not allow CLONE permission to add prerequisites', async () => {
      authorize(CURRICULUM_PERMISSION.CLONE);

      await request(app.getHttpServer())
        .post(prerequisiteUrl)
        .send({ prerequisiteConceptId })
        .expect(403);

      expect(prerequisites.add).not.toHaveBeenCalled();
    });

    it('allows cloning with only CLONE permission', async () => {
      authorize(CURRICULUM_PERMISSION.CLONE);

      await request(app.getHttpServer()).post(cloneUrl).send({}).expect(201);
    });

    it('allows hierarchy updates with only UPDATE permission', async () => {
      authorize(CURRICULUM_PERMISSION.UPDATE);

      await request(app.getHttpServer()).patch(moveUrl).send({ parentUnitId }).expect(200);
    });

    it('allows prerequisites with only UPDATE permission', async () => {
      authorize(CURRICULUM_PERMISSION.UPDATE);

      await request(app.getHttpServer())
        .post(prerequisiteUrl)
        .send({ prerequisiteConceptId })
        .expect(201);
    });

    it('ignores untrusted actor identity headers', async () => {
      await request(app.getHttpServer())
        .post(cloneUrl)
        .set('X-User-Id', randomUUID())
        .send({})
        .expect(201);

      expect(cloning.clone).toHaveBeenCalledWith(
        expect.objectContaining({
          actorUserId: userId,
        }),
      );
    });
  });
});
