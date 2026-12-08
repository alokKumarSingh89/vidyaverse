import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import {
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

import { CurriculumQueryService } from '../services/curriculum-query.service.js';

import { PublicationAuditQueryService } from '../services/publication-audit-query.service.js';

import { CurriculumQueryController } from './curriculum-query.controller.js';

describe('Curriculum query REST API', () => {
  let app: INestApplication;

  const userId = randomUUID();
  const sessionId = randomUUID();
  const curriculumId = randomUUID();
  const versionId = randomUUID();
  const conceptId = randomUUID();

  const prefix = '/api/v1';

  const curriculumUrl = `${prefix}/curricula`;

  const versionsUrl = `${curriculumUrl}/${curriculumId}/versions`;

  const versionUrl = `${prefix}/curriculum-versions/${versionId}`;

  const unitsUrl = `${versionUrl}/units`;

  const conceptsUrl = `${versionUrl}/concepts`;

  const conceptUrl = `${conceptsUrl}/${conceptId}`;

  const auditUrl = `${versionUrl}/publication/audit`;

  const curriculum = {
    listCurricula: vi.fn(),
    listVersions: vi.fn(),
    getVersion: vi.fn(),
    listUnits: vi.fn(),
    listConcepts: vi.fn(),
    getConcept: vi.fn(),
  };

  const audit = {
    list: vi.fn(),
  };

  let principal: AuthenticatedPrincipal | undefined;

  const readRoutes = [curriculumUrl, versionsUrl, versionUrl, unitsUrl, conceptsUrl, conceptUrl];

  const allRoutes = [...readRoutes, auditUrl];

  const paginatedRoutes = [curriculumUrl, versionsUrl, unitsUrl, conceptsUrl, auditUrl];

  function authorize(...permissions: string[]) {
    principal = {
      userId,
      sessionId,
      permissions,
    };
  }

  function expectNoQuery() {
    for (const operation of Object.values(curriculum)) {
      expect(operation).not.toHaveBeenCalled();
    }

    expect(audit.list).not.toHaveBeenCalled();
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [CurriculumQueryController],

      providers: [
        CurriculumPermissionGuard,

        {
          provide: CurriculumQueryService,
          useValue: curriculum,
        },

        {
          provide: PublicationAuditQueryService,
          useValue: audit,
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

    authorize(CURRICULUM_PERMISSION.READ, CURRICULUM_PERMISSION.AUDIT_READ);

    const emptyResult = {
      items: [],

      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
        hasNext: false,
        hasPrevious: false,
      },
    };

    curriculum.listCurricula.mockResolvedValue(emptyResult);

    curriculum.listVersions.mockResolvedValue(emptyResult);

    curriculum.listUnits.mockResolvedValue(emptyResult);

    curriculum.listConcepts.mockResolvedValue(emptyResult);

    curriculum.getVersion.mockResolvedValue({
      id: versionId,
    });

    curriculum.getConcept.mockResolvedValue({
      id: conceptId,
    });

    audit.list.mockResolvedValue(emptyResult);
  });

  afterAll(async () => {
    await app?.close();
  });

  it.each(allRoutes)('rejects unauthenticated requests to %s', async (url) => {
    principal = undefined;

    await request(app.getHttpServer()).get(url).expect(401);

    expectNoQuery();
  });

  it.each(allRoutes)('rejects mutation-only permissions for %s', async (url) => {
    authorize(CURRICULUM_PERMISSION.UPDATE);

    await request(app.getHttpServer()).get(url).expect(403);

    expectNoQuery();
  });

  it.each(readRoutes)('allows READ permission for %s', async (url) => {
    authorize(CURRICULUM_PERMISSION.READ);

    await request(app.getHttpServer()).get(url).expect(200).expect('Cache-Control', 'no-store');
  });

  it.each(readRoutes)('does not allow AUDIT_READ to access %s', async (url) => {
    authorize(CURRICULUM_PERMISSION.AUDIT_READ);

    await request(app.getHttpServer()).get(url).expect(403);

    expectNoQuery();
  });

  it('rejects READ-only publication audit access', async () => {
    authorize(CURRICULUM_PERMISSION.READ);

    await request(app.getHttpServer()).get(auditUrl).expect(403);

    expectNoQuery();
  });

  it('allows AUDIT_READ publication audit access', async () => {
    authorize(CURRICULUM_PERMISSION.AUDIT_READ);

    await request(app.getHttpServer())
      .get(auditUrl)
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(audit.list).toHaveBeenCalledWith(
      versionId,
      expect.objectContaining({
        page: 1,
        limit: 20,
      }),
    );
  });

  it('uses default pagination', async () => {
    await request(app.getHttpServer()).get(curriculumUrl).expect(200);

    expect(curriculum.listCurricula).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        limit: 20,
      }),
    );
  });

  it('converts pagination query parameters', async () => {
    await request(app.getHttpServer())
      .get(curriculumUrl)
      .query({
        page: '3',
        limit: '50',
      })
      .expect(200);

    expect(curriculum.listCurricula).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 3,
        limit: 50,
      }),
    );
  });

  const invalidPaginationCases = paginatedRoutes.flatMap((url) =>
    [
      'page=0',
      'page=-1',
      'page=1001',
      'page=1.5',
      'page=abc',
      'page=1e2',
      'limit=0',
      'limit=101',
      'limit=2.5',
      'limit=abc',
      'page=1&page=2',
    ].map((query) => ({
      url,
      query,
    })),
  );

  it.each(invalidPaginationCases)(
    'rejects invalid pagination $query on $url',
    async ({ url, query }) => {
      await request(app.getHttpServer()).get(`${url}?${query}`).expect(400);

      expectNoQuery();
    },
  );

  it.each(paginatedRoutes)('rejects unknown query fields on %s', async (url) => {
    await request(app.getHttpServer())
      .get(url)
      .query({
        actorUserId: randomUUID(),
      })
      .expect(400);

    expectNoQuery();
  });

  it('normalizes curriculum search', async () => {
    await request(app.getHttpServer())
      .get(curriculumUrl)
      .query({
        search: '  Mathematics  ',
      })
      .expect(200);

    expect(curriculum.listCurricula).toHaveBeenCalledWith(
      expect.objectContaining({
        search: 'Mathematics',
      }),
    );
  });

  it('rejects empty search terms', async () => {
    await request(app.getHttpServer()).get(curriculumUrl).query({ search: '   ' }).expect(400);

    expectNoQuery();
  });

  it('rejects invalid catalog status', async () => {
    await request(app.getHttpServer()).get(curriculumUrl).query({ status: 'INVALID' }).expect(400);

    expectNoQuery();
  });

  it('rejects invalid curriculum version status', async () => {
    await request(app.getHttpServer()).get(versionsUrl).query({ status: 'INVALID' }).expect(400);

    expectNoQuery();
  });

  it('rejects invalid curriculum identifiers', async () => {
    await request(app.getHttpServer()).get(`${curriculumUrl}/invalid/versions`).expect(400);

    expectNoQuery();
  });

  it('rejects invalid version identifiers', async () => {
    await request(app.getHttpServer()).get(`${prefix}/curriculum-versions/invalid`).expect(400);

    expectNoQuery();
  });

  it('rejects invalid concept identifiers', async () => {
    await request(app.getHttpServer()).get(`${conceptsUrl}/invalid`).expect(400);

    expectNoQuery();
  });

  it('rejects invalid concept unit filters', async () => {
    await request(app.getHttpServer()).get(conceptsUrl).query({ unitId: 'invalid' }).expect(400);

    expectNoQuery();
  });

  it('forwards version identifiers', async () => {
    await request(app.getHttpServer()).get(versionUrl).expect(200);

    expect(curriculum.getVersion).toHaveBeenCalledWith(versionId);
  });

  it('forwards concept and version identifiers', async () => {
    await request(app.getHttpServer()).get(conceptUrl).expect(200);

    expect(curriculum.getConcept).toHaveBeenCalledWith(versionId, conceptId);
  });

  it('preserves missing resource responses', async () => {
    curriculum.getVersion.mockRejectedValue(new NotFoundException());

    await request(app.getHttpServer()).get(versionUrl).expect(404);
  });
});
