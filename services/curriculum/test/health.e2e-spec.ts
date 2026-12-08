import 'reflect-metadata';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import request from 'supertest';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { configureApplication } from '../src/config/app.configuration.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { assertTestDatabase } from './helpers/test-database.js';

describe('Curriculum Service health E2E', () => {
  let app: INestApplication;

  let prisma: PrismaService;

  beforeAll(async () => {
    assertTestDatabase();

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();

    configureApplication(app);

    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    vi.restoreAllMocks();

    await app?.close();
  });

  it('returns successful liveness', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health/live').expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'curriculum',
    });
  });

  it('prevents health response caching', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/health/live')
      .expect('Cache-Control', 'no-store')
      .expect(200);
  });

  it('returns security headers', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/health/live')
      .expect('X-Content-Type-Options', 'nosniff')
      .expect(200);
  });

  it('returns 404 for unknown endpoints', async () => {
    await request(app.getHttpServer()).get('/api/v1/unknown').expect(404);
  });

  it('allows configured CORS origins', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/health/live')
      .set('Origin', 'http://localhost:3000')
      .expect('Access-Control-Allow-Origin', 'http://localhost:3000')
      .expect(200);
  });

  it('rejects unknown CORS origins', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/live')
      .set('Origin', 'https://untrusted.example')
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('returns readiness using real PostgreSQL', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect('Cache-Control', 'no-store')
      .expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'curriculum',
      checks: {
        database: 'up',
      },
    });
  });

  it('returns sanitized 503 on readiness failure', async () => {
    const spy = vi
      .spyOn(prisma, 'ping')
      .mockRejectedValueOnce(new Error('Sensitive database failure'));

    try {
      const response = await request(app.getHttpServer()).get('/api/v1/health/ready').expect(503);

      expect(response.body).toMatchObject({
        status: 'unavailable',
        checks: {
          database: 'down',
        },
      });

      expect(JSON.stringify(response.body)).not.toContain('Sensitive database failure');
    } finally {
      spy.mockRestore();
    }
  });

  it('preserves liveness during a simulated database failure', async () => {
    const spy = vi.spyOn(prisma, 'ping').mockRejectedValue(new Error('Database unavailable'));

    try {
      await request(app.getHttpServer()).get('/api/v1/health/ready').expect(503);

      await request(app.getHttpServer()).get('/api/v1/health/live').expect(200);
    } finally {
      spy.mockRestore();
    }
  });
});
