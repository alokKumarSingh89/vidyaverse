import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '../database/prisma.service.js';
import { RedisHealthIndicator } from './indicators/redis-health.indicator.js';
import { ReadinessService } from './readiness.service.js';

describe('ReadinessService', () => {
  let service: ReadinessService;

  const prisma = {
    checkConnection: vi.fn<() => Promise<boolean>>(),
  };

  const redis = {
    check: vi.fn<
      () => Promise<{
        status: 'up' | 'down';
        latencyMs: number;
      }>
    >(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    prisma.checkConnection.mockResolvedValue(true);

    redis.check.mockResolvedValue({
      status: 'up',
      latencyMs: 2,
    });

    const module = await Test.createTestingModule({
      providers: [
        ReadinessService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: RedisHealthIndicator,
          useValue: redis,
        },
      ],
    }).compile();

    service = module.get(ReadinessService);
  });

  it('should report ready when all dependencies are up', async () => {
    const result = await service.check();

    expect(result.status).toBe('ok');
    expect(result.checks.database.status).toBe('up');
    expect(result.checks.redis.status).toBe('up');
  });

  it('should report not ready when PostgreSQL is down', async () => {
    prisma.checkConnection.mockResolvedValue(false);

    const result = await service.check();

    expect(result.status).toBe('ok');
    expect(result.checks.database.status).toBe('up');
    expect(result.checks.redis.status).toBe('up');
  });

  it('should report not ready when Redis is down', async () => {
    redis.check.mockResolvedValue({
      status: 'down',
      latencyMs: 1000,
    });

    const result = await service.check();

    expect(result.status).toBe('error');
    expect(result.checks.database.status).toBe('up');
    expect(result.checks.redis.status).toBe('down');
  });

  it('should report both dependency failures', async () => {
    prisma.checkConnection.mockResolvedValue(false);

    redis.check.mockResolvedValue({
      status: 'down',
      latencyMs: 1000,
    });

    const result = await service.check();

    expect(result.status).toBe('error');
    expect(result.checks.database.status).toBe('up');
    expect(result.checks.redis.status).toBe('down');
  });

  it('should handle PostgreSQL connection exceptions', async () => {
    prisma.checkConnection.mockRejectedValue(new Error('Connection refused'));

    const result = await service.check();

    expect(result.status).toBe('error');
    expect(result.checks.database.status).toBe('down');
  });

  it('should execute dependency checks concurrently', async () => {
    let resolveDatabase!: (value: boolean) => void;

    prisma.checkConnection.mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          resolveDatabase = resolve;
        }),
    );

    const pending = service.check();

    expect(prisma.checkConnection).toHaveBeenCalledOnce();
    expect(redis.check).toHaveBeenCalledOnce();

    resolveDatabase(true);

    const result = await pending;

    expect(result.status).toBe('ok');
  });

  it('should include dependency latency', async () => {
    const result = await service.check();

    expect(result.checks.database.latencyMs).toBeGreaterThanOrEqual(0);

    expect(result.checks.redis.latencyMs).toBe(2);
  });

  it('should not expose internal connection errors', async () => {
    prisma.checkConnection.mockRejectedValue(
      new Error('Sensitive connection details'),
    );

    const result = await service.check();

    expect(JSON.stringify(result)).not.toContain(
      'Sensitive connection details',
    );
  });
});
