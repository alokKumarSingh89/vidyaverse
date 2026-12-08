import 'reflect-metadata';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import request from 'supertest';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { configureApplication } from '../src/config/app.configuration.js';

describe('Curriculum Service health E2E', () => {
  let app: INestApplication;

  beforeAll(async () => {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error('Test environment required');
    }

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();

    configureApplication(app);

    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /api/v1/health/live returns 200', async () => {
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

  it('does not grant CORS access to unknown origins', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/live')
      .set('Origin', 'https://untrusted.example')
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
