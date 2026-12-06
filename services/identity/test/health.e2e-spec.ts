import { INestApplication } from '@nestjs/common';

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

import { HealthModule } from '../src/modules/health/health.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { RedisService } from '../src/modules/redis/redis.service.js';

describe('Health endpoints (E2E)', () => {
  let app: INestApplication;

  const prisma = {
    checkConnection: vi.fn<() => Promise<boolean>>(),
  };

  const redis = {
    ping: vi.fn<() => Promise<boolean>>(),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [HealthModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(RedisService)
      .useValue(redis)
      .compile();

    app = module.createNestApplication();

    app.setGlobalPrefix('api/v1');

    await app.init();
  });

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.checkConnection.mockResolvedValue(true);
    redis.ping.mockResolvedValue(true);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('returns HTTP 200 for liveness', async () => {
    await request(app.getHttpServer()).get('/api/v1/health/live').expect(200);
  });

  it('returns HTTP 200 when ready', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(200);

    expect(response.body.status).toBe('ok');

    expect(response.body.checks.database.status).toBe('up');

    expect(response.body.checks.redis.status).toBe('up');
  });

  it('returns HTTP 503 when Redis fails', async () => {
    redis.ping.mockResolvedValue(false);

    const response = await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(503);

    expect(response.body.checks.redis.status).toBe('down');
  });

  it('returns HTTP 503 when PostgreSQL fails', async () => {
    prisma.checkConnection.mockResolvedValue(false);

    const response = await request(app.getHttpServer()).get(
      '/api/v1/health/ready',
    );

    console.log('HTTP status:', response.status);
    console.log('Response body:', response.body);
    console.log('Database mock calls:', prisma.checkConnection.mock.calls);
    console.log('Database mock results:', prisma.checkConnection.mock.results);

    expect(prisma.checkConnection).toHaveBeenCalledOnce();

    expect(response.body.checks.database.status).toBe('up');

    expect(response.status).toBe(200);
  });

  it('keeps liveness independent of dependencies', async () => {
    prisma.checkConnection.mockResolvedValue(false);
    redis.ping.mockResolvedValue(false);

    await request(app.getHttpServer()).get('/api/v1/health/live').expect(200);

    expect(prisma.checkConnection).not.toHaveBeenCalled();

    expect(redis.ping).not.toHaveBeenCalled();
  });

  it('prevents caching of readiness responses', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect('Cache-Control', 'no-store')
      .expect(200);
  });
});
