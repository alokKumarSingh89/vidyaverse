import 'reflect-metadata';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import request from 'supertest';
import type { App } from 'supertest/types.js';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

describe('Identity Service (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.setGlobalPrefix('api/v1');

    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /api/v1/health/live should return 200', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/live')
      .expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'identity',
      timestamp: expect.any(String),
      uptimeSeconds: expect.any(Number),
    });
  });

  it('should return 404 for an unknown endpoint', async () => {
    await request(app.getHttpServer()).get('/api/v1/unknown').expect(404);
  });

  it('should require the configured API prefix', async () => {
    await request(app.getHttpServer()).get('/health/live').expect(404);
  });
  it('GET /api/v1/health/ready should return 200', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',

      service: 'identity',

      checks: {
        database: {
          status: 'up',

          latencyMs: expect.any(Number),
        },
      },
    });
  });
});
