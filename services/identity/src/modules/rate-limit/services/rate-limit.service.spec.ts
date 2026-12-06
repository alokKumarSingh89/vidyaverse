import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ServiceUnavailableException } from '@nestjs/common';

import type { RedisService } from '../../redis/redis.service.js';

import { RateLimitService } from './rate-limit.service.js';

const policy = {
  name: 'registration',

  limit: 5,

  windowMs: 60_000,
};

describe('RateLimitService', () => {
  const redis = {
    configuration: {
      namespace: 'vidyaverse:test',
    },

    evaluate: vi.fn(),
  };

  let service: RateLimitService;

  beforeEach(() => {
    vi.resetAllMocks();

    service = new RateLimitService(redis as unknown as RedisService);
  });

  it('allows the first request', async () => {
    redis.evaluate.mockResolvedValue([
      1,

      60000,
    ]);

    const result = await service.consume(
      policy,

      '127.0.0.1',
    );

    expect(result.allowed).toBe(true);

    expect(result.remaining).toBe(4);
  });

  it('allows the final permitted request', async () => {
    redis.evaluate.mockResolvedValue([
      5,

      30000,
    ]);

    const result = await service.consume(
      policy,

      '127.0.0.1',
    );

    expect(result.allowed).toBe(true);

    expect(result.remaining).toBe(0);
  });

  it('rejects excessive requests', async () => {
    redis.evaluate.mockResolvedValue([
      6,

      30000,
    ]);

    const result = await service.consume(
      policy,

      '127.0.0.1',
    );

    expect(result.allowed).toBe(false);

    expect(result.retryAfterSeconds).toBe(30);
  });

  it('rounds retry duration upward', async () => {
    redis.evaluate.mockResolvedValue([
      6,

      1501,
    ]);

    const result = await service.consume(
      policy,

      '127.0.0.1',
    );

    expect(result.retryAfterSeconds).toBe(2);
  });

  it('does not expose raw IP in Redis keys', async () => {
    redis.evaluate.mockResolvedValue([
      1,

      60000,
    ]);

    await service.consume(
      policy,

      '192.0.2.1',
    );

    const keys = redis.evaluate.mock.calls[0][1];

    expect(keys[0]).not.toContain('192.0.2.1');

    expect(keys[0]).toMatch(/^vidyaverse:test:registration:[a-f0-9]{64}$/);
  });

  it('fails closed when Redis is unavailable', async () => {
    redis.evaluate.mockRejectedValue(new Error('Redis unavailable'));

    await expect(
      service.consume(
        policy,

        '127.0.0.1',
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('rejects malformed Redis results', async () => {
    redis.evaluate.mockResolvedValue('unexpected-result');

    await expect(
      service.consume(
        policy,

        '127.0.0.1',
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('rejects invalid policies', async () => {
    await expect(
      service.consume(
        {
          ...policy,

          limit: 0,
        },

        '127.0.0.1',
      ),
    ).rejects.toThrow('Invalid rate limit configuration');

    expect(redis.evaluate).not.toHaveBeenCalled();
  });
});
