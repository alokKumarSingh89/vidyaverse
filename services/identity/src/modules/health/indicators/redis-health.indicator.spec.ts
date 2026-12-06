import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RedisService } from '../../redis/redis.service.js';
import { RedisHealthIndicator } from './redis-health.indicator.js';

describe('RedisHealthIndicator', () => {
  let indicator: RedisHealthIndicator;

  const redis = {
    ping: vi.fn<() => Promise<boolean>>(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    const module = await Test.createTestingModule({
      providers: [
        RedisHealthIndicator,
        {
          provide: RedisService,
          useValue: redis,
        },
      ],
    }).compile();

    indicator = module.get(RedisHealthIndicator);
  });

  it('should report Redis as up', async () => {
    redis.ping.mockResolvedValue(true);

    const result = await indicator.check();

    expect(result.status).toBe('up');
  });

  it('should report Redis as down', async () => {
    redis.ping.mockResolvedValue(false);

    const result = await indicator.check();

    expect(result.status).toBe('down');
  });

  it('should handle Redis connection errors', async () => {
    redis.ping.mockRejectedValue(new Error('Connection refused'));

    const result = await indicator.check();

    expect(result.status).toBe('down');
  });

  it('should report dependency latency', async () => {
    redis.ping.mockResolvedValue(true);

    const result = await indicator.check();

    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('should execute one ping per health check', async () => {
    redis.ping.mockResolvedValue(true);

    await indicator.check();

    expect(redis.ping).toHaveBeenCalledTimes(1);
  });
});
